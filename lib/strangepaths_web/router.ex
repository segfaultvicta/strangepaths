defmodule StrangepathsWeb.Router do
  use StrangepathsWeb, :router

  import StrangepathsWeb.UserAuth

  pipeline :browser do
    plug(:accepts, ["html"])
    plug(:fetch_session)
    plug(:fetch_live_flash)
    plug(:put_root_layout, {StrangepathsWeb.LayoutView, :root})
    plug(:protect_from_forgery)
    plug(:put_secure_browser_headers)
    plug(:fetch_current_user)
    plug(:fetch_user_role)
    plug(:fetch_devour_count)
    plug(:fetch_site_settings)
  end

  pipeline :api do
    plug(:accepts, ["json"])
  end

  scope "/", StrangepathsWeb do
    pipe_through(:browser)

    get("/", PageController, :index)
    get("/activity", PageController, :activity)

    # Secure music file serving
    get("/music/:guid", MusicFileController, :serve)

    # Reference listing of player-visible rites (must precede live /cosmos/:id)
    get("/cosmos/rites", RiteListingController, :index)

    live_session :app, on_mount: {StrangepathsWeb.NotificationHooks, :subscribe} do
      live("/observatory", ObservatoryLive)
      live("/observatory/oikoumene", OikoumeneLive)

      live("/ost", OstLive)
      live("/ost/:id", SongLive)

      live("/scenes", Scenes)
      live("/scenes/archives", Scenes.Archives)
      live("/scenes/archives/elsewhere/:week", Scenes.Archives)
      live("/scenes/archives/:slug", Scenes.Archives)

      live("/content", ContentIndexLive)
      live("/content/:slug", ContentLive)

      live("/avatars/admin", AvatarAdminLive)

      live("/lab/cardgen", CardGenLive)

      live("/codex", DeckLive.Index, :index)
      live("/codex/new", DeckLive.Index, :new)

      live("/codex/:id", DeckLive.Show, :show)
      live("/codex/:id/show/edit", DeckLive.Show, :edit)

      live("/cosmos", CardLive.Index, :index)
      live("/cosmos/new", CardLive.Index, :new)

      live("/cosmos/:id", CardLive.Show, :show)
      live("/cosmos/:id/show/edit", CardLive.Show, :edit)

      live("/ceremony", CeremonyLive.Index, :index)
      live("/ceremony/new", CeremonyLive.Index, :new)
      live("/ceremony/:id", CeremonyLive.Show, :show)

      live("/rumor", RumorMapLive.Show, :show)
      live("/rumor/archive", RumorMapLive.Archive, :index)
      live("/rumor/archive/snapshot/:id", RumorMapLive.Archive, :snapshot)
      live("/rumor/snapshot/:id", RumorMapLive.Snapshot, :show)

      live("/bbs", BBSLive.BoardList, :index)
      live("/bbs/:board_slug", BBSLive.ThreadList, :index)
      live("/bbs/:board_slug/new", BBSLive.ThreadList, :new)
      live("/bbs/:board_slug/:thread_id", BBSLive.Thread, :show)

      live("/library", LibraryLive.FolioList, :index)
      live("/library/new", LibraryLive.FolioList, :new)
      live("/library/admin", LibraryLive.Admin)
      live("/library/:slug/compose", LibraryLive.Composer, :compose)
      live("/library/:slug/history", LibraryLive.FolioHistory, :show)
      live("/library/:slug", LibraryLive.Folio, :show)
    end
  end

  # Other scopes may use custom stacks.
  # scope "/api", StrangepathsWeb do
  #   pipe_through :api
  # end

  # Enables the Swoosh mailbox preview in development.
  #
  # Note that preview only shows emails that were sent by the same
  # node running the Phoenix server.
  if Mix.env() == :dev do
    scope "/dev" do
      pipe_through(:browser)

      forward("/mailbox", Plug.Swoosh.MailboxPreview)
    end
  end

  ## Authentication routes

  scope "/", StrangepathsWeb do
    pipe_through([:browser, :redirect_if_user_is_authenticated])

    get("/users/register", UserRegistrationController, :new)
    post("/users/register", UserRegistrationController, :create)
    get("/users/log_in", UserSessionController, :new)
    post("/users/log_in", UserSessionController, :create)
    get("/users/reset_password", UserResetPasswordController, :new)
    post("/users/reset_password", UserResetPasswordController, :create)
    get("/users/reset_password/:token", UserResetPasswordController, :edit)
    put("/users/reset_password/:token", UserResetPasswordController, :update)
  end

  # The LiveDashboard (process internals; it can kill processes): dragons only.
  scope "/", StrangepathsWeb do
    import Phoenix.LiveDashboard.Router
    pipe_through([:browser, :require_authenticated_user, :require_dragon])

    live_dashboard("/dashboard", metrics: StrangepathsWeb.Telemetry)
  end

  scope "/", StrangepathsWeb do
    pipe_through([:browser, :require_authenticated_user])

    live_session :app_authenticated, on_mount: {StrangepathsWeb.NotificationHooks, :subscribe} do
      live("/users/admin", UserAdminLive)
    end

    get("/users/settings", UserSettingsController, :edit)
    put("/users/settings", UserSettingsController, :update)
    get("/users/settings/confirm_email/:token", UserSettingsController, :confirm_email)
  end

  scope "/", StrangepathsWeb do
    pipe_through([:browser])

    delete("/users/log_out", UserSessionController, :delete)
    get("/users/confirm", UserConfirmationController, :new)
    post("/users/confirm", UserConfirmationController, :create)
    get("/users/confirm/:token", UserConfirmationController, :edit)
    post("/users/confirm/:token", UserConfirmationController, :update)
  end
end
