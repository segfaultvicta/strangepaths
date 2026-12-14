defmodule StrangepathsWeb.OikoumeneLiveTest do
  use StrangepathsWeb.ConnCase

  import Phoenix.LiveViewTest

  @path "/observatory/oikoumene"
  # Every aria-* attribute is checked too (see forbidden_hits/1).
  @name_attrs ~w(title alt placeholder)

  test "renders the oikoumene hook root for anonymous visitors", %{conn: conn} do
    {:ok, view, html} = live(conn, @path)

    assert has_element?(view, "#oikoumene[phx-hook=Oikoumene][phx-update=ignore]")
    assert has_element?(view, "#oikoumene canvas[data-surface]")
    assert has_element?(view, "#oikoumene canvas[data-overlay]")
    assert has_element?(view, "#oikoumene section[data-panel='orrery'] canvas[data-machine]")
    assert has_element?(view, "#oikoumene section[data-panel='oikoumene'] canvas[data-globe]")
    assert has_element?(view, "#oikoumene section[data-panel='oikoumene'] canvas[data-globe-rings]")
    assert has_element?(view, "#oikoumene [data-astrolabe]")

    for path <-
          ~w(oikoumene-sky.json background-stars.bin star-atlas.png surface-colors.png heightmap-rg.png
             giant-clouds.png giant-lightning.png city-textures.json city-floor.png city-gnosis-masks.png
             city-gnosis-canals.png city-gnosis-silver.png eclipse-events.json) do
      assert html =~ "/images/oikoumene/#{path}"
    end
  end

  test "the astrolabe's mount carries its labels, and the globe its site buttons", %{conn: conn} do
    {:ok, view, html} = live(conn, @path)
    assert has_element?(view, "#oikoumene [data-astrolabe]")

    doc = Floki.parse_document!(html)

    # The device and its plaque are drawn by the hook (astrolabe.js); the template holds their mounts and every label.
    for selector <- ["[data-astrolabe]", "[data-readout][data-label-turn-month]", "[data-astrolabe-date]"] do
      assert Floki.find(doc, "section.oikoumene-astrolabe #{selector}") != [], "missing #{selector}"
    end

    [device] = Floki.find(doc, "[data-astrolabe]")

    for label <- ~w(device round solar eclipse day lever next previous) do
      assert [text] = Floki.attribute(device, "data-label-#{label}")
      assert text != ""
    end

    # The time bar is gone (2026-12-11).
    assert Floki.find(doc, "[data-timebar]") == []

    # No site dropdown and no labelled panel toggles (2026-12-11): sites are chosen on the globe.
    assert Floki.find(doc, "select[data-site-select]") == []
    assert Floki.find(doc, "button[data-toggle]") == []

    buttons = Floki.find(doc, "section[data-panel] button[data-site]")

    assert Enum.map(buttons, &(Floki.attribute(&1, "data-site") |> hd())) ==
             ~w(near pole rim far alsos)

    assert Enum.map(buttons, &(Floki.attribute(&1, "aria-label") |> hd())) == [
             "Synydron",
             "Telesterion",
             "Theoria Hypsiste",
             "Teratourgeion",
             "Alsos Machedatos"
           ]

    assert [selected] = Enum.filter(buttons, &(Floki.attribute(&1, "aria-pressed") == ["true"]))
    assert Floki.attribute(selected, "data-site") == ["near"]
  end

  test "every baked asset referenced by the hook root is served", %{conn: conn} do
    doc = conn |> get(@path) |> html_response(200) |> Floki.parse_document!()

    [{_tag, attrs, _children}] = Floki.find(doc, "#oikoumene")

    paths =
      for {_name, value} <- attrs,
          String.starts_with?(value, "/images/"),
          do: value

    # The sky, stars, atlas, maps, clouds and lightning (7), Synydron's city textures (5: scripts/lib/city-bake.mjs)
    # and the Round's eclipses (1: scripts/lib/eclipse-bake.mjs).
    assert length(paths) == 21

    for path <- paths do
      assert conn |> get(path) |> response(200)
    end
  end

  test "the worker script referenced by the hook root is served", %{conn: conn} do
    doc = conn |> get(@path) |> html_response(200) |> Floki.parse_document!()

    [{_tag, attrs, _children}] = Floki.find(doc, "#oikoumene")
    worker = Map.fetch!(Map.new(attrs), "data-worker")

    assert worker =~ ~r{^/assets/oikoumene/worker\.js}
    assert conn |> get(worker) |> response(200)
  end

  test "page title is Observatory", %{conn: conn} do
    doc = conn |> get(@path) |> html_response(200) |> Floki.parse_document!()

    title = doc |> Floki.find("title") |> Floki.text() |> String.trim()
    assert title == "Observatory"
  end

  # Linked from the site nav by a globe icon since 2026-12-14 (user decision; it was hidden before). The link's
  # visible text, title and aria-label must still keep the name rule.
  test "the site nav links the observatory and the globe by icons, for any role", %{conn: conn} do
    player = Strangepaths.AccountsFixtures.user_fixture()

    dragon =
      Strangepaths.Repo.update!(
        Ecto.Changeset.change(Strangepaths.AccountsFixtures.user_fixture(), role: :dragon)
      )

    for conn <- [conn, log_in_user(build_conn(), player), log_in_user(build_conn(), dragon)] do
      doc = conn |> get("/rumor") |> html_response(200) |> Floki.parse_document!()
      links = Floki.find(doc, ~s(a[href="/observatory/oikoumene"]))
      assert links != []
      assert Floki.find(doc, ~s(a[href="/observatory"])) != []

      for link <- links do
        visible = [Floki.text(link) | Floki.attribute(link, "title") ++ Floki.attribute(link, "aria-label")]
        refute Enum.any?(visible, &(&1 =~ ~r/oikoumene|drakon|eschara/i))
      end
    end
  end

  test "the music player's events and broadcasts are handled, not crashed on", %{conn: conn} do
    {:ok, view, _html} = live(conn, @path)

    # An event the page doesn't own, and a queue broadcast: both used to crash or be dropped.
    render_hook(view, "not_a_music_event", %{})
    send(view.pid, %{event: "stopped", payload: %{}})
    send(view.pid, :unrelated_message)

    assert render(view) =~ "oikoumene"
    assert Process.alive?(view.pid)
  end

  test "no visible text, title or label names the world, giant or sun", %{conn: conn} do
    dead_doc = conn |> get(@path) |> html_response(200) |> Floki.parse_document!()
    assert forbidden_hits(dead_doc) == []

    {:ok, view, _html} = live(conn, @path)
    connected_doc = view |> render() |> Floki.parse_document!()
    assert forbidden_hits(connected_doc) == []

    # Guard against a vacuous pass: the connected render must carry labels.
    assert length(Floki.find(connected_doc, "[data-label-template]")) >= 1
    assert length(Floki.find(connected_doc, "[aria-label]")) >= 10
  end

  test "the panels have one glyph, with a label and icon and no visible text", %{conn: conn} do
    {:ok, _view, html} = live(conn, @path)
    doc = Floki.parse_document!(html)

    assert [glyph] = Floki.find(doc, "button[data-panels-toggle]")
    assert Floki.attribute(glyph, "aria-label") == ["Orrery and moon globe"]
    assert Floki.find(glyph, "svg[aria-hidden='true']") != []
    assert Floki.text(glyph) |> String.trim() == ""

    panels = Floki.find(doc, "section[data-panel]")
    assert length(panels) == 2

    for panel <- panels do
      assert Floki.attribute(panel, "hidden") == []
    end
  end

  defp forbidden_hits(doc) do
    doc = doc |> Floki.filter_out("script") |> Floki.filter_out("style")

    text_hits =
      doc
      |> Floki.text(sep: " ")
      |> then(&Regex.scan(~r/oikoumene|drakon|eschara/i, &1))
      |> Enum.map(&hd/1)

    attr_hits =
      for {_tag, attrs} <- element_nodes(doc),
          {name, value} <- attrs,
          name in @name_attrs or String.starts_with?(name, "aria-") or
            String.starts_with?(name, "data-label"),
          Regex.match?(~r/oikoumene|drakon|eschara/i, value),
          do: {name, value}

    text_hits ++ attr_hits
  end

  defp element_nodes(doc) do
    doc
    |> Floki.find("*")
    |> Enum.map(fn {tag, attrs, _children} -> {tag, attrs} end)
  end
end
