defmodule StrangepathsWeb.OikoumeneLive do
  @moduledoc """
  Hidden planetarium page at /observatory/oikoumene. A thin shell: the
  `Oikoumene` JS hook owns everything inside the root element. Visible text,
  labels and the page title must never use the proper names Oikoumene, Drakon
  or Eschara (the design plan's name rule; generic words such as "the giant"
  and "the sun" are fine); all label strings live in the template.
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

  # The music player on this page: its buttons and the player hook push events here, and the queue's broadcasts arrive
  # here; both are forwarded to it (StrangepathsWeb.MusicBroadcast), as on every page with the player.
  @impl true
  def handle_event(event, params, socket) do
    case forward_music_client_event(event, params, socket) do
      :not_music_event -> {:noreply, socket}
      result -> result
    end
  end

  @impl true
  def handle_info(msg, socket) do
    case forward_music_event(msg, socket) do
      :not_music_event -> {:noreply, socket}
      result -> result
    end
  end
end
