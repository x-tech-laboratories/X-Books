# X-Books as X-App's Nix lib builds it; the flake and shell.nix both read it.
{
  name = "x-books";
  display_name = "X-Books";
  env_prefix = "X_BOOKS";
  src = ../.;
  description = "Books to read, with reads, a reading journal, series and goals, synced through your own server";
  module_description = "a web app for tracking books that its devices sync with";
  desktop_comment = "Books to read, with reads, a journal, series and goals";
  desktop_categories = [ "Utility" ];
  port = 7810;
  # The daemon's libp2p sync port, TCP and UDP, which the module's syncPort defaults to and openFirewall opens.
  sync_port = 27811;
  database_file = "books.db";
  sync_example = "https://books.example.org/api/";
  # The server keeps its plugins beside its data.
  server_config = dir: { plugins_folder = "${dir}/plugins"; };
}
