defmodule StrangepathsWeb.ObservatoryLive do
  @moduledoc """
  The Library Annex Observatory: a WebGL planetarium of the northern dome.

  Entirely client-side (the `Observatory` hook in assets/js/observatory.js);
  this LiveView only supplies the shell and static asset URLs.
  """
  use StrangepathsWeb, :live_view

  import StrangepathsWeb.MusicBroadcast

  @impl true
  def mount(_params, session, socket) do
    socket = assign_defaults(session, socket)
    subscribe_to_music(socket)

    {:ok, assign(socket, :page_title, "Observatory")}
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
