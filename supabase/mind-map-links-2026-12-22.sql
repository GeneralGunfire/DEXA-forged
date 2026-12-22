-- Run AFTER 20261222000500_screen_share_mind_maps.sql. Adds three whiteboard links to Mind maps.
insert into public.mind_maps (title, url, kind, notes, platform_id)
select v.title, v.url, 'whiteboard', v.notes, null
from (values
  ('DEXA platforms by section',
   'https://claude.ai/artifact/J7KJ3cgMiEVGrTuN5zxhHp',
   'The 13 platforms recorded in Forged, grouped by section, with role views under their app. Drawn 22 Dec 2026.'),
  ('Shared core: what is decided',
   'https://claude.ai/artifact/MKSwTfR6T7DTciEnvt2hp7',
   '4 agreed and 15 provisional shared core decisions, as recorded in Forged on 22 Dec 2026.'),
  ('Open questions and blockers',
   'https://claude.ai/artifact/RiDVdSihYgXcSXcgU6eMC6',
   '15 open questions and 1 blocker (Information Regulator authorisation), grouped by theme. Drawn 22 Dec 2026.')
) as v(title, url, notes);
