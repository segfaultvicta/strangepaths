defmodule StrangepathsWeb.OikoumeneLive do
  @moduledoc """
  Hidden planetarium page at /observatory/oikoumene. A thin shell: the
  `Oikoumene` JS hook owns everything inside the root element. Visible text
  must never name the world, the giant or the sun (see the design plan's name
  rule); all label strings live in the template.
  """

  use StrangepathsWeb, :live_view

  import StrangepathsWeb.MusicBroadcast

  @sites [
    {"near", "Synydron"},
    {"pole", "Telesterion"},
    {"rim", "Theoria Hypsiste"},
    {"far", "Teratourgeion"},
    {"alsos", "Alsos Machedatos"}
  ]

  @impl true
  def mount(_params, session, socket) do
    socket = assign_defaults(session, socket)
    subscribe_to_music(socket)

    {:ok, assign(socket, page_title: "Observatory", sites: @sites)}
  end
end
