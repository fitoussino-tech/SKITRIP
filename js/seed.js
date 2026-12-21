// Content for the MIM28 ski trip app.
// Rooms, bingo squares and the vote are defined here. Challenges, the programme and the
// salamander's message start from here in the demo; on the real site they live in Supabase
// and are edited in the back office (admin.html).
(function () {
  var teamNames = ['Powder Pandas', 'Les Marmottes', 'Raclette Royale', 'Black Diamond Divas',
    'Fondue Fighters', 'Yeti Squad', null, 'Snow Problem', 'Genepi Gang', 'Chairlift Chatters',
    'Tartiflette Titans', 'Off-Piste Pirates', 'Slalom Llamas', 'Frozen Assets', 'The Snowballers'];
  var seedPoints = [860, 790, 735, 690, 640, 585, 430, 520, 470, 410, 365, 300, 255, 190, 120];
  var pool = ['Lea', 'Marco', 'Sofia', 'Jonas', 'Ines', 'Hugo', 'Mia', 'Arthur', 'Chloe', 'Lucas',
    'Emma', 'Paul', 'Nina', 'Tom', 'Jade', 'Louis', 'Sara', 'Max', 'Zoe', 'Adam',
    'Lina', 'Noe', 'Eva', 'Leo', 'Alma', 'Sam', 'Rose', 'Theo', 'Anna', 'Milo'];
  // team colours: the first 20 are the rooms' starting colours, the rest more choice when naming a team
  var palette = ['#FF5C7A', '#FF8A3D', '#FFC933', '#3DBE6B', '#2BD4C4', '#4DA3FF', '#8B7BFF', '#E05CFF',
    '#FF7AC8', '#B6E33A', '#00B8D9', '#FFA8A8', '#C9A0FF', '#7FE0A2', '#FFD98A',
    '#FFFFFF', '#9AA7FF', '#FF6B4A', '#5CE1E6', '#D4FF6A',
    '#E63946', '#FF006E', '#FB5607', '#FFBE0B', '#8AC926', '#06D6A0', '#118AB2', '#3A86FF',
    '#6A4C93', '#9B5DE5', '#F15BB5', '#00F5D4', '#A47148', '#C0C0C0', '#2B2D42', '#FFD6A5'];

  var teams = teamNames.map(function (name, i) {
    var members = [];
    for (var k = 0; k < 6; k++) members.push(pool[(i * 7 + k * 3) % pool.length]);
    return {
      id: 't' + (i + 1),
      code: i === 6 ? 'DEMO' : 'R' + (101 + i),
      room: 'Room ' + (i + 1),
      name: name,
      color: palette[i],
      members: i === 6 ? ['Noam', 'Thibault', 'Lea', 'Marco', 'Sofia', 'Jonas'] : members
    };
  });

  window.SEED = {
    summit: 2000,            // points that equal the summit
    today: 'tue',            // day shown before and after the trip (during it, the calendar decides)
    dates: { mon: '2027-01-04', tue: '2027-01-05', wed: '2027-01-06', thu: '2027-01-07', fri: '2027-01-08', sat: '2027-01-09' },
    racePart: 40,            // points for taking part in a race (the podium is awarded in the back office)
    palette: palette,
    teams: teams,
    seedPoints: seedPoints,
    message: "Bonjour skiers! Fresh snow, fresh challenges. Four ways to climb today. Don't forget your proof!",
    challenges: [
      { id: 'c1', day: 'tue', kind: 'race', title: 'Kilometre kings', points: 200, closes: '17:00', unit: 'km',
        desc: "Your room's average distance per person today. Upload a Strava screenshot.",
        prize: '200 / 140 / 100 for the top three, 40 for taking part' },
      { id: 'c2', day: 'tue', kind: 'race', title: 'Speed trap', points: 200, closes: '17:00', unit: 'km/h',
        desc: 'The fastest top speed recorded in your room today. Screenshot or it did not happen.',
        prize: '200 / 140 / 100 for the top three, 40 for taking part' },
      { id: 'c3', day: 'tue', kind: 'mission', title: 'First chair', points: 60, closes: '10:00',
        desc: 'Photo of your room on a chairlift before 10:00.' },
      { id: 'c4', day: 'tue', kind: 'mission', title: 'Salamander spotted', points: 80, closes: '18:00',
        desc: 'Draw the salamander in the snow. Artistic merit is not required.' }
    ],
    bingoPoints: 50, bingoLine: 100, bingoFull: 200,
    bingo: [
      'Selfie with someone called Armand', 'Spot a wild animal', 'Whole room on one chairlift photo',
      'Build a snowman wearing a hoodie', 'High-five a ski instructor', 'Whole room at breakfast before 8:30',
      'Photo with three other rooms', 'Ski in a conga line', 'Photo at the highest point of the resort',
      'Photo with the DJ', 'Human pyramid in the snow', 'Find a stranger in your jacket colour',
      'Cook something for another room', 'Synchronised snow angels', 'Learn a Savoyard word from a local',
      'Recreate a famous painting on the slopes'
    ].map(function (text, i) { return { id: 'b' + (i + 1), text: text }; }),
    votes: [
      // open from midnight between Wednesday's costume night and Thursday, until 14:00 Thursday (Paris time).
      // The database enforces the same window (settings 'votes', schema_v7_vote_window.sql).
      { id: 'v1', title: 'Best costume', opens: '2027-01-07T00:00:00+01:00', closes: '2027-01-07T14:00:00+01:00',
        note: 'Which room wore it best? One vote each, and not for your own room.' }
    ],
    days: [['mon', 'Mon 4'], ['tue', 'Tue 5'], ['wed', 'Wed 6'], ['thu', 'Thu 7'], ['fri', 'Fri 8'], ['sat', 'Sat 9']],
    // The programme from "MIM28 Ski Trip - Timetable" (30 Nov 2026), participant version: the
    // organisers' internal notes are left out. The live site reads the same list from the
    // events table (supabase/programme_2027.sql); organisers edit it in the back office.
    programme: '2026-11-30b',
    schedule: {
      mon: [['21:15', 'Bus leaves Fontainebleau', 'Parking de la Faisanderie, around 21:15: exact time shared closer to the date. One suitcase in the hold and one small bag on board.'],
            ['—', 'Not on the bus?', 'Travel on your own and join us on Tuesday.']],
      tue: [['07:00', 'Arrival in Les Menuires', 'Apartments open: check-in and room allocation.'],
            ['09:00', 'Breakfast', 'Offered by Yoonly.'],
            ['Morning', 'Ski passes and gear', 'Pick up your pass and gear and collect your discount wristband, then free skiing in Les Menuires! How passes and keys are handed out will be shared before the trip.'],
            ['12:30', 'BBQ at 1850', 'Hot dogs, organised by Yoonly 1850.'],
            ['16:00', 'Après-ski at 1850', 'DJ set.'],
            ['Evening', 'Welcome drink at Jacks', '']],
      wed: [['09:00', 'Free skiing', 'All day.'],
            ['14:00', 'Après-ski at La Folie Douce', 'Leave before 16:00.'],
            ['Evening', 'Pregame: wine tasting night', 'Details to follow.'],
            ['00:00', 'Costume night at Le Leeberty', 'Bring your costume. Discount with your wristband.']],
      thu: [['09:00', 'Ski in costume', ''],
            ['12:00', 'BBQ at Sunny + group photo', 'Sign-up link (paid) sent about 5 days before. Intermediate level needed: the way back is a blue run.'],
            ['16:00', 'Après-ski at 1850', 'Until 19:00, with our DJs.'],
            ['Evening', 'Raclette at Les Mouflons', 'Sign-up link sent about 5 days before (raclette + charcuterie).'],
            ['Pregame', 'Beers and ciders offered', 'How much your room gets depends on its ranking in the game.'],
            ['00:00', 'Clubbing at Le Leeberty', '']],
      fri: [['All day', 'Free day', ''],
            ['Lunch', 'La Folie Douce', 'Lunch and afternoon. Leave before 16:00, and safety first!'],
            ['18:00', 'Clean your apartment', 'To get the deposit back: surfaces wiped, dishes clean, windows OK, floors spotless, bathroom and toilets tidy. A surprise if every apartment passes!']],
      sat: [['08:00', 'Check-out', 'Until 10:00. Leave the apartment clean; bags go in the luggage room.'],
            ['Morning', 'Optional 5th ski day', 'You can shower at the spa before leaving.'],
            ['TBD', 'Bus back to Fontainebleau', 'Departure time to be confirmed. Arriving in Fontainebleau in the evening.']]
    }
  };
})();
