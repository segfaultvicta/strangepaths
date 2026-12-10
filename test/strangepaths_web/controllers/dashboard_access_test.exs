defmodule StrangepathsWeb.DashboardAccessTest do
  use StrangepathsWeb.ConnCase

  import Strangepaths.AccountsFixtures

  # The LiveDashboard shows process internals and can kill processes: dragons only.
  test "a logged-out visitor is sent to log in", %{conn: conn} do
    assert redirected_to(get(conn, "/dashboard")) =~ "/users/log_in"
  end

  test "a logged-in player is turned away", %{conn: conn} do
    conn = conn |> log_in_user(user_fixture()) |> get("/dashboard")
    assert redirected_to(conn) == "/"
  end

  test "a dragon can open it", %{conn: conn} do
    dragon = Strangepaths.Repo.update!(Ecto.Changeset.change(user_fixture(), role: :dragon))
    conn = conn |> log_in_user(dragon) |> get("/dashboard")
    # The dashboard redirects to its home page on first visit.
    assert conn.status in [200, 302]
    if conn.status == 302, do: assert(redirected_to(conn) =~ "/dashboard")
  end
end
