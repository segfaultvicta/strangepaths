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
    assert has_element?(view, "#oikoumene section[data-panel='eschara']")
    assert has_element?(view, "#oikoumene section[data-panel='drakon']")
    assert has_element?(view, "#oikoumene section[data-panel='oikoumene']")
    assert has_element?(view, "#oikoumene [data-timebar]")

    for path <-
          ~w(oikoumene-sky.json background-stars.bin star-atlas.png surface-colors.png heightmap-rg.png
             giant-clouds.png giant-lightning.png city-textures.json city-floor.png city-gnosis-masks.png
             city-gnosis-canals.png city-gnosis-silver.png) do
      assert html =~ "/images/oikoumene/#{path}"
    end
  end

  test "the time bar renders its calendar, playback, site and panel controls", %{conn: conn} do
    {:ok, view, html} = live(conn, @path)
    assert has_element?(view, "#oikoumene [data-timebar]")

    doc = Floki.parse_document!(html)
    timebar = "[data-timebar]"

    for selector <- [
          "[data-calendar-date]",
          "[data-calendar-clock]",
          "[data-track]",
          "input[data-scrub][aria-label=Time]",
          "input[data-rate]",
          "input[data-zoom]",
          "select[data-site-select]"
        ] do
      assert Floki.find(doc, "#{timebar} #{selector}") != [],
             "missing #{selector} in the time bar"
    end

    assert length(Floki.find(doc, "#{timebar} button[data-toggle]")) == 3

    options = Floki.find(doc, "#{timebar} select[data-site-select] option")

    assert Enum.map(options, &(Floki.attribute(&1, "value") |> hd())) ==
             ~w(near pole rim far alsos)

    assert Enum.map(options, &Floki.text(&1)) == [
             "Synydron",
             "Telesterion",
             "Theoria Hypsiste",
             "Teratourgeion",
             "Alsos Machedatos"
           ]

    assert [selected] = Enum.filter(options, &(Floki.attribute(&1, "selected") != []))
    assert Floki.attribute(selected, "value") == ["near"]
  end

  test "every baked asset referenced by the hook root is served", %{conn: conn} do
    doc = conn |> get(@path) |> html_response(200) |> Floki.parse_document!()

    [{_tag, attrs, _children}] = Floki.find(doc, "#oikoumene")

    paths =
      for {_name, value} <- attrs,
          String.starts_with?(value, "/images/"),
          do: value

    # The sky, stars, atlas, maps, clouds and lightning (7), and Synydron's city textures (5: scripts/lib/city-bake.mjs).
    assert length(paths) == 12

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

  test "the oikoumene page is not linked from /observatory or the site nav, for any role", %{conn: conn} do
    html = conn |> get("/observatory") |> html_response(200)
    refute html =~ "/observatory/oikoumene"

    # The nav changes with role (dragon-only links), so a logged-in player and a dragon are checked too.
    player = Strangepaths.AccountsFixtures.user_fixture()

    dragon =
      Strangepaths.Repo.update!(
        Ecto.Changeset.change(Strangepaths.AccountsFixtures.user_fixture(), role: :dragon)
      )

    for user <- [player, dragon] do
      html = build_conn() |> log_in_user(user) |> get("/observatory") |> html_response(200)
      refute html =~ "/observatory/oikoumene"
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
    assert length(Floki.find(connected_doc, "[data-label-template]")) >= 2
    assert length(Floki.find(connected_doc, "[aria-label]")) >= 10
  end

  test "the three panel toggles start pressed, with their labels and icons and no visible text",
       %{conn: conn} do
    {:ok, _view, html} = live(conn, @path)
    doc = Floki.parse_document!(html)

    toggles = Floki.find(doc, "[data-timebar] button[data-toggle]")

    assert Enum.map(toggles, &(Floki.attribute(&1, "data-toggle") |> hd())) ==
             ~w(eschara drakon oikoumene)

    assert Enum.map(toggles, &(Floki.attribute(&1, "aria-pressed") |> hd())) == ~w(true true true)

    assert Enum.map(toggles, &(Floki.attribute(&1, "aria-label") |> hd())) == [
             "Sun and orbit",
             "The giant and the moon",
             "Globe"
           ]

    for toggle <- toggles do
      assert Floki.find(toggle, "svg[aria-hidden='true']") != []
      assert Floki.text(toggle) |> String.trim() == ""
    end

    panels = Floki.find(doc, "section[data-panel]")
    assert length(panels) == 3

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
