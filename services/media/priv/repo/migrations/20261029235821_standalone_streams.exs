defmodule Media.Repo.Migrations.StandaloneStreams do
  use Ecto.Migration

  def up do
    alter table(:streams) do
      modify :guild_id, :binary_id, null: true
    end

    # Previous versions could leave several live streams after concurrent starts.
    execute """
    UPDATE streams SET status = 'ended', ended_at = NOW(), viewer_count = 0
    WHERE id IN (SELECT id FROM (
      SELECT id, row_number() OVER (PARTITION BY host_id ORDER BY started_at DESC NULLS LAST, id) AS n
      FROM streams WHERE status = 'live'
    ) ranked WHERE n > 1)
    """

    create unique_index(:streams, [:host_id],
             where: "status = 'live'",
             name: :one_live_stream_per_host
           )
  end

  def down do
    drop index(:streams, [:host_id], name: :one_live_stream_per_host)
    # Standalone streams are retained on rollback; restoring NOT NULL would discard history.
  end
end
