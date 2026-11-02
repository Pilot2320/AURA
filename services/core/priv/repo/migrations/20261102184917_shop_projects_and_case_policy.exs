defmodule Core.Repo.Migrations.ShopProjectsAndCasePolicy do
  use Ecto.Migration

  def up do
    create index(:shop_inventory, [:user_id, :item_id, :acquired_at, :id],
             name: :shop_inventory_duplicate_lookup
           )

    execute """
    CREATE TABLE shop_pet_projects (
      id text PRIMARY KEY, project jsonb NOT NULL, revision integer NOT NULL DEFAULT 1,
      author_id uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
    )
    """

    execute """
    CREATE TABLE shop_pet_publications (
      id uuid PRIMARY KEY, project_id text NOT NULL, project_revision integer NOT NULL,
      project jsonb NOT NULL, portrait bytea NOT NULL, author_id uuid NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
    """

    # Existing IDs stay stable; inventory and equipment are untouched.
    execute """
    WITH config(id,name,price,rarity,percent,pet) AS (VALUES
      ('basic','Мэйк ап',50,'blue',40,false), ('basic','Мэйк ап',50,'pink',30,false),
      ('basic','Мэйк ап',50,'red',20,false), ('basic','Мэйк ап',50,'gold',10,false),
      ('pets','Первый друг',50,'blue',65,true), ('pets','Первый друг',50,'pink',25,true),
      ('pets','Первый друг',50,'red',10,true),
      ('premium','Легендарный спутник',500,'red',70,true),
      ('premium','Легендарный спутник',500,'gold',30,true)
    ), entries AS (
      SELECT c.*, s.id AS item_id,
        count(*) OVER (PARTITION BY c.id,c.rarity) AS count
      FROM config c JOIN shop_items s ON s.rarity=c.rarity AND (s.category='pet')=c.pet
      WHERE s.enabled AND ((s.id=s.category||'-classic-'||s.rarity AND
        s.category IN ('avatar_frame','theme','sound_pack','animation_pack','nickname_style')) OR s.id='avatar_frame-static-'||s.rarity OR
        s.id ~ '^pet-(kitten|puppy|hamster|fox|piglet|bunny|hippo|dragon)-(blue|pink|red|gold)$')
    ), pools AS (
      SELECT id,name,price,jsonb_agg(jsonb_build_object('item_id',item_id,'weight',percent*840/count) ORDER BY item_id) AS pool
      FROM entries GROUP BY id,name,price
    )
    UPDATE shop_cases b SET name=p.name,price=p.price,pool=p.pool,revision=b.revision+1,updated_at=now()
      FROM pools p WHERE b.id=p.id
    """

    # Fail atomically if a customized/disabled legacy catalog cannot supply a rarity.
    execute """
    DO $check$
    DECLARE box record; expected record; percentages jsonb; total bigint; weight bigint;
    BEGIN
      FOR box IN SELECT id,pool FROM shop_cases WHERE id IN ('basic','pets','premium') LOOP
        percentages := CASE box.id
          WHEN 'basic' THEN '{"blue":40,"pink":30,"red":20,"gold":10}'::jsonb
          WHEN 'pets' THEN '{"blue":65,"pink":25,"red":10}'::jsonb
          ELSE '{"red":70,"gold":30}'::jsonb END;
        SELECT sum((entry->>'weight')::bigint) INTO total FROM jsonb_array_elements(box.pool) entry;
        FOR expected IN SELECT key,value FROM jsonb_each_text(percentages) LOOP
          SELECT sum((entry->>'weight')::bigint) INTO weight
            FROM jsonb_array_elements(box.pool) entry JOIN shop_items i ON i.id=entry->>'item_id'
            WHERE i.rarity=expected.key;
          IF total IS NULL OR total<=0 OR coalesce(weight,0)*100<>expected.value::bigint*total THEN
            RAISE EXCEPTION 'Cannot migrate case %: missing or invalid rarity %',box.id,expected.key;
          END IF;
        END LOOP;
      END LOOP;
    END $check$;
    """
  end

  def down do
    drop index(:shop_inventory, [:user_id, :item_id, :acquired_at, :id],
           name: :shop_inventory_duplicate_lookup
         )

    drop table(:shop_pet_publications)
    drop table(:shop_pet_projects)
    # Economic configuration is deliberately not reverted on rollback.
  end
end
