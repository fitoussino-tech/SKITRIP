-- ====================================================================
-- MIM28 Ski Trip — the programme, from "MIM28 Ski Trip - Timetable" (2026-11-30b)
-- Participant version: the organisers' internal notes are left out.
--
-- Replaces everything on the Schedule tab. Run it once in Supabase: SQL Editor -> New query
-- -> paste -> Run. Afterwards, edit single entries in the back office (Programme).
-- Generated from js/seed.js so the demo and the live site show the same thing.
-- ====================================================================
begin;
delete from events where true;
insert into events (day, time, title, detail, position) values
  ('mon', '21:15', 'Bus leaves Fontainebleau', 'Parking de la Faisanderie, around 21:15: exact time shared closer to the date. One suitcase in the hold and one small bag on board.', 10),
  ('mon', '—', 'Not on the bus?', 'Travel on your own and join us on Tuesday.', 20),
  ('tue', '07:00', 'Arrival in Les Menuires', 'Apartments open: check-in and room allocation.', 10),
  ('tue', '09:00', 'Breakfast', 'Offered by Yoonly.', 20),
  ('tue', 'Morning', 'Ski passes and gear', 'Pick up your pass and gear and collect your discount wristband, then free skiing in Les Menuires! How passes and keys are handed out will be shared before the trip.', 30),
  ('tue', '12:30', 'BBQ at 1850', 'Hot dogs, organised by Yoonly 1850.', 40),
  ('tue', '16:00', 'Après-ski at 1850', 'DJ set.', 50),
  ('tue', 'Evening', 'Welcome drink at Jacks', '', 60),
  ('wed', '09:00', 'Free skiing', 'All day.', 10),
  ('wed', '14:00', 'Après-ski at La Folie Douce', 'Leave before 16:00.', 20),
  ('wed', 'Evening', 'Pregame: wine tasting night', 'Details to follow.', 30),
  ('wed', '00:00', 'Costume night at Le Leeberty', 'Bring your costume. Discount with your wristband.', 40),
  ('thu', '09:00', 'Ski in costume', '', 10),
  ('thu', '12:00', 'BBQ at Sunny + group photo', 'Sign-up link (paid) sent about 5 days before. Intermediate level needed: the way back is a blue run.', 20),
  ('thu', '16:00', 'Après-ski at 1850', 'Until 19:00, with our DJs.', 30),
  ('thu', 'Evening', 'Raclette at Les Mouflons', 'Sign-up link sent about 5 days before (raclette + charcuterie).', 40),
  ('thu', 'Pregame', 'Beers and ciders offered', 'How much your room gets depends on its ranking in the game.', 50),
  ('thu', '00:00', 'Clubbing at Le Leeberty', '', 60),
  ('fri', 'All day', 'Free day', '', 10),
  ('fri', 'Lunch', 'La Folie Douce', 'Lunch and afternoon. Leave before 16:00, and safety first!', 20),
  ('fri', '18:00', 'Clean your apartment', 'To get the deposit back: surfaces wiped, dishes clean, windows OK, floors spotless, bathroom and toilets tidy. A surprise if every apartment passes!', 30),
  ('sat', '08:00', 'Check-out', 'Until 10:00. Leave the apartment clean; bags go in the luggage room.', 10),
  ('sat', 'Morning', 'Optional 5th ski day', 'You can shower at the spa before leaving.', 20),
  ('sat', 'TBD', 'Bus back to Fontainebleau', 'Departure time to be confirmed. Arriving in Fontainebleau in the evening.', 30);
commit;
