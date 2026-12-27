// All lines of the live commentary. Two people talk: the lead commentator (0) and the analyst (1), a former driver with a dry sense of humour.
// One pool = [who speaks, how excited 0..1, lines]. talk.js picks a line, fills the places and drops it when a place cannot be filled or a condition does not hold.
// Conditions stand in front of a line: "[wet]" only on a wet road, "[!rain]" only while it is not raining, "[W,stopped]" both. The words are explained in talk.js (tags).
// Places: {me} our driver or our car, {dr} our driver as a person ("the Voltara" is a car and has no visor), {R} a rival, {B} and {C} more rivals, {L} the leader, {W} the winner, {p} our place, {q} our place on the grid, {o} the place fought for,
// {n} a number of places or cars, {cars} all cars, {g} a gap, {h} an earlier or second gap, {G} the gap to the leader, {d} a difference in time, {c} a corner, {dir} its direction,
// {at} " at corner" or nothing, {t} the circuit, {side} left or right, {wh} which wheel, {sec} which sector, {time} {best} {aim} {year} times, {D} the difference to the real pole time,
// {low} our worst place so far, {near} the gap to the nearest car, {lap} and {total} "three", {laps} and {togo} "three laps", {left} "on the last lap", {kmh}, {fact} and {fact2} (small first letter).
// Rules: short sentences that sound good when a computer reads them, British spelling, nothing that the game cannot know, no real driver, team, sponsor or series, no "he" or "she".
export const POOLS = {
/* ---------- before the start ---------- */
intro: [0, .35, `This is {t}. {me} is {p}.
{p} on the grid, {me}.
Race day at {t}, and {me} is {p}.
Hello from {t}! {me} is {p}.
{me}, {p} on the grid.
It's {t}, and it's {p} for {me}.
Welcome to {t}. {me} starts {p} today.
{t} it is, and {me} lines up {p}.
Here we are at {t}. From {p} on the grid, {me}.
The grid is set at {t}, with {me} in {p}.
Engines screaming at {t}. {me} goes from {p}.
Race time at {t}, and it's {p} on the grid for {me}.
{t} is ready. So is {me}, starting {p}.
[big] {cars} cars on the grid at {t}, {me} sitting {p}.
{laps} of {t} ahead, and {me} starts {p}.
Hearts are pounding at {t}. {p} on the grid, {me}.
Good to have you with us at {t}. {me} goes from {p}.
The talking stops here. {me} starts {p} at {t}.
[big] A full grid at {t}, and {me} is {p}.`],
introPole: [0, .4, `Pole position for {me}!
{me} is on pole at {t}!
{me} has pole position at {t}. Nothing ahead but empty road.
Pole position at {t} for {me}. The best seat in the house.
First on the grid at {t}, {me}. Now comes the hard part, staying there.
{t}, and {me} starts from the very front.
The view from pole at {t} belongs to {me} today.
{me} leads the grid away at {t}. Everybody else gets to look at that rear wing.`],
introNight: [0, .4, `Night race at {t}. {me} is {p}.
{t} under the lights! {me} is {p}.
Night racing at {t}. {me} starts {p} under the floodlights.
Good evening from {t}. {p} on the grid for {me}.
The floodlights are blazing at {t}, and {me} goes from {p}.
Darkness all around, daylight on the track. {me} starts {p} at {t}.
[big] {cars} cars gleaming under the lamps at {t}. {me} is {p}.
The sun has gone, the show hasn't. {t} by night, {me} in {p}.
Black sky, bright road. This is {t}, and {me} starts {p}.
{t} after dark. Is there a better place to be? {me} is {p}.`],
gridLight: [0, .4, `Light rain at {t}, just before the start.
A damp, slippery grid at {t}.
Raindrops on the grid at {t}.
It's raining a little at {t}.
The road's already shining at {t}. Light rain, and {me} starts {p}.
Drizzle at {t}, just enough to make this tricky. {me} is {p}.
[day] Umbrellas up at {t}. Not a downpour, but enough. {me} goes from {p}.
A wet start at {t}. {me} lines up {p}, and nobody knows the grip.
Steady light rain here at {t}. From {p} on the grid, {me}.
Soft rain, hard nerves. {me} starts {p} at {t}.
The rain's only light at {t}, but the grip has gone with it. {me} is {p}.
Rain on every visor at {t}. {me} starts {p}.
Wet road, light rain, nervous feet. {me} goes from {p} at {t}.
A shower at {t}, right on time for the start. {me} is {p}.
A greasy road at {t}, and rain still in the air. {p} on the grid, {me}.
It isn't pouring, it's just awkward. Light rain at {t}, {me} in {p}.`],
gridLightAn: [1, .15, `Gentle feet, everybody.
It'll be slippery off the line.
Mind the white lines.
Half throttle is plenty today.
The painted lines are like ice when it's damp. Stay off them.
It's the first corner that worries me. Nobody knows the grip yet.
The usual line will be the slippery one. Look for rougher tarmac.
A soft right foot. That's how you get away in this.
Drizzle's the worst. You only find the limit by going over it.
One lap of patience. Let the others find out how slippery it is.
Too much throttle now, and that's three places gone.
You can't see the grip from up here. You can't see it from the car, either.`],
gridHeavy: [0, .5, `It's pouring at {t}!
Heavy rain at {t}, and no sign of an end.
{t} is soaked!
Rain, rain, rain at {t}!
What a downpour at {t}! {me} starts {p} in the middle of all this.
Water's running across the road at {t}. {me} is {p} in all this rain.
[day] What a day to go racing. {t} is soaked, and {me} starts {p}.
The heavens have opened over {t}. {p} on the grid for {me}.
The rain just won't let up at {t}. {me} goes from {p}.
[W] Full wet tyres for everybody at {t}, and they'll need them. {me} starts {p}.
{t} is half under water, and we're going racing. {me} is {p}.
Torrential rain at {t}. From {p} on the grid, {me}.
This is proper rain. {me} starts {p} at {t}, and you can barely see the front row.
Rain hammering down on {t}. It's {p} for {me}.
Nobody brought a boat, so they'll have to race. A drenched {t}, {me} in {p}.
You could swim to the first corner at {t}. {me} starts {p}.`],
gridHeavyAn: [1, .2, `Good luck to all of them.
Easy on the throttle.
The first corner will be interesting.
I'm glad I'm up here.
If you're at the back, you're driving into a white wall.
Don't race the first lap. Survive it.
In this, the brake pedal is only a suggestion.
Take every braking point you know, and throw it away.
Rain like this makes heroes. It also makes a lot of scrap.
Start gently. Too much throttle and you just spin on the spot.
The ones in front can see. Everybody else has to guess.
I'd want a window seat for this one. Inside.`],
gridNightWet: [0, .5, `A wet night at {t}.
Rain and floodlights at {t}!
The road shines like glass at {t} tonight. {me} starts {p}.
Every lamp is mirrored in the road at {t}. It's wet, it's dark, and {me} is {p}.
Dark, wet and slippery. Welcome to {t}, with {me} in {p}.
Night and rain together at {t}. {p} on the grid, {me}.
The rain falls through the floodlights at {t}, and {me} waits in {p}.
[pour] It's pouring under the lamps at {t}. {me} goes from {p}.
{t} is black and silver tonight, soaked and shining. {me} starts {p}.`],
introRow: [0, .4, `{R} just ahead on the grid, {B} right behind.
{R} in front, {B} behind. Here come the lights.
Pole position belongs to {L}. Watch the lights now.
{L} has the best view in the house, from pole.
{L} on pole, and every pair of eyes on those lights.`],
introFree: [0, .25, `Welcome to {t}. No rivals today, just the clock.
{t}, an open road, and {me} on it alone.
Free laps at {t}. This one's all about rhythm.
A quiet {t}, and nobody on the road but {me}.
Just one car, one circuit and one stopwatch at {t}.
Time to explore {t}. No pressure, only lap time.
[rain] Free laps at {t}, with the rain for company.
[night] {t} by night, floodlights on, and only one car to look at.`],
/* ---------- lights out ---------- */
go: [0, 1, `Lights out, and we are racing at {t}!
The lights go out, and the field surges forward!
Lights out! A whole wall of noise, charging to the first corner!
Off go the lights, and off go the cars!
Lights out, and it's a drag race to the first corner!
The lights are gone, and so are they!
Lights out! Hard on the throttle, and here comes the first corner!
And they're racing! Everybody looking for a gap!
Lights out! Who dares, and who blinks?
It's go at {t}! Elbows out, everyone!
There they go! The {t} race is under way!
Five red lights, and now none! They're off!
[big] And that's the start! {cars} cars, one corner, not enough road!`],
goWet: [0, 1, `Lights out, and they vanish into the spray!
They're racing at {t}, and straight away nobody can see a thing!
The lights are out, and a wall of water goes up at {t}!
And they're off! Wheels spinning, water flying!
Lights out! Easy on the throttle, everyone!
Away they go, slithering towards the first corner!
It's go at {t}, and the whole field disappears in white!
Lights out! It's a river, and they're racing on it!`],
goNight: [0, 1, `Lights out, and off they go into the night at {t}!
The red lights go out, the floodlights stay on, and we're racing!
[big] And they're away, {cars} cars tearing through the night!
Lights out at {t}, and the dark is full of noise!
Into the night they charge! The race is on at {t}!
Off they go, under the lamps, flat out for the first corner!`],
goFree: [0, .4, `And the first lap is under way.
Off we go. A standing start, so the next lap's the real one.
And away rolls {me}. Let's see how quickly this comes together.
The clock's running at {t}.
Out onto the circuit, with nobody in the way.
And {me} is off to find a rhythm.`],
startGain: [0, .85, `What a launch! {me} is up to {p} already!
Brilliant getaway! From {q} to {p} in a few seconds!
{me} has made up {n} already. {p} now!
Look at that start! {p}, up from {q} on the grid!
{me} finds the gaps and grabs {p}!
Rocket start! {n} gained before the race has even settled!
A fearless opening from {me}, now {p}!
That launch was worth {n}! {p} for {me}!
Up to {p}! {dr} read that start perfectly!
{me} slices through the pack and comes out {p}!
[wet] {me} finds grip where nobody else does! {p} already!
[night] A flash under the floodlights, and {me} is {p} already!`],
startHold: [0, .5, `{me} holds {p} off the line.
An even start for {me}, still {p}.
Clean away, and {me} keeps {p}.
No places won, none lost. {me} is {p}.
{me} settles into {p} as the pack sorts itself out.
Tidy start, {p} for {me}, just as on the grid.
The first shuffle's done and {me} is still {p}.
{p} on the grid, {p} on the road. Steady start from {me}.
[wet] No wheelspin, no drama. {me} keeps {p}.`],
startLoss: [0, .55, `A slow getaway, and {me} drops to {p}.
That start has cost {me}. Down to {p}.
{me} is swallowed up off the line, now {p}.
Not the launch they wanted. {me} slips from {q} to {p}.
Oh, bogged down at the start! {p} now for {me}.
The pack streams past {me}, who's down in {p}.
[wet] Too much wheelspin on a wet road! {me} falls to {p}.
{n} lost off the line. It's {p} for {me}.`],
startLead: [0, 1, `Unbelievable start! {me} leads the race!
From {q} on the grid to the lead! What a launch from {me}!
{me} is in front! Past the whole lot of them, and the race has only just begun!`],
startPole: [0, .8, `{me} keeps the lead! A perfect start from pole!
Pole position, and still in front! {me} leads the field away!
{me} gets away cleanly, and it's still first place!
Nobody gets past {me} off the line! What a way to begin!
A lovely start from the front! {me} shows them all a clean pair of heels!`],
startAn: [1, .4, `The start is about grip and nerve, and that had both.
Cold blooded, that. Pick a lane and trust it.
Every place won on lap one is a place you don't have to fight for later.
That's the cheapest overtaking you'll do all day.
You practise that a thousand times, for five seconds of glory.
Half of a good start is in the feet. The other half is looking far enough ahead.`],
startLossAn: [1, .2, `Don't try to win it all back on lap one.
It happens. A touch too much throttle and you're standing still.
No panic. The order after ten seconds isn't the order at the flag.
Everyone's had a start like that. The good ones forget it by the first corner.`],
/* ---------- the first corner ---------- */
first: [0, .7, `Through the first corner they go, {me} in {p}.
First corner done, and {me} is {p}.
They pour through {c}, {me} running {p}.
Everybody squeezes into {c}! {me} is {p}!
{c} for the first time today, and {me} comes out {p}.
Nose to tail through {c}. {me} in {p}.
They fan out at the first corner! {me} is {p}.
[mid] {me} comes out of {c} in {p}, with cars on every side.
[wet] Into a wall of spray at {c}, and {me} comes out {p}.
[wet] They slither through {c}! {me} is {p}!
[night] The whole pack pours through {c} under the lamps! {me} is {p}!`],
/* everybody is through and nobody has crashed */
firstSafe: [0, .6, `All {cars} cars are through the first corner in one piece!
Everybody's made it through {c}! That's a small miracle.
No carnage at the first corner. {cars} went in, {cars} came out.
Clean as a whistle through {c}. Well done, the lot of them.
They've all survived the first corner! Now we can breathe.
Not one car lost at {c}. That's how you start a motor race.
The whole pack gets through {c} without a crash.
A tidy first corner from everyone. I didn't expect that!
A very grown-up first corner. All {cars} are still with us.
No broken wings, no spinning cars. The first corner was kind to us.
Through {c} they stream, all {cars} of them, and nobody's missing.
[wet] In these conditions, all {cars} through the first corner! Remarkable!`],
firstSafeAn: [1, .3, `Somebody must have given them a talking-to beforehand.
You can't win it at the first corner. They all remembered that today.
Leave each other a car's width and it works. Every time.
That's the most dangerous ten seconds of the day, gone.
When it goes well it looks easy. From the inside it never is.
I always held my breath through the first one. You can let it out now.
Good discipline. The brave moves can wait for lap two.`],
/* contact, but nobody is out */
firstHit: [0, .6, `There was contact in the pack, but everybody's still running.
Bumps and bruises at the first corner, nothing worse.
A bit of wheel banging back there, and they all carry on.
Not the cleanest first corner, but all {cars} cars are still going.
Some bodywork was swapped at {c}, but nobody's out.
A scrappy first corner, and still {cars} cars in the race.`],
/* ---------- the circuit ---------- */
trackLead: [0, .15, `One lap here is {km} kilometres, with {turns} corners.
A lap of {t} runs to {km} kilometres.
{km} kilometres of {t}, over and over again.
The longest flat-out stretch here is around {str} metres.
About {str} metres of full throttle, that's the longest straight at {t}.
{ups} metres between the lowest and the highest point of this lap.
Up and down it goes at {t}. {ups} metres from bottom to top.`],
track: [1, .1, `{turns} corners a lap here, and you need to like all of them.
{km} kilometres a lap. It feels shorter when you're having a good day.
[race] About {str} metres, the longest straight here. That's where the slipstream pays.
{t} asks for patience in the slow parts and courage in the fast ones.
The road climbs and falls by {ups} metres around here. You feel that in the brakes.
The slowest corner of the lap is {slow}. The exit is everything there.
If you want to find time here, start with {slow}. It's the slowest point on the lap.
[dry] The quickest bend here is {fast}. That one takes belief.
[dry] It's {fast} that separates the brave from the rest. The fastest corner of the lap.`],
city: [1, .15, `The barriers are close here. Precision before bravery.
Not much room between these walls. Tidy hands are fast hands.
On streets like these, the wall's always listening.
There's no lawn to run onto here, only barriers.
You use every centimetre of road here, and not one more.`],
fact: [1, .15, `{fact}.
Here's one for you. {fact}.
[past] A little bit of history. {fact}.
Did you know that {fact2}?`],
/* the lead answers a fact */
/* the same facts from the lead, and what the analyst says to that */
factLead: [0, .2, `{fact}.
A little something about {t}. {fact}.
[past] From the history books. {fact}.
For those of you new to {t}, {fact2}.`],
factLeadAn: [1, .2, `And I've walked every metre of it. In the rain.
You've got a new notebook, I see.
They tell you that on your first day here. Then you crash and forget it.
True. And it still catches people out.
I like this place. It doesn't forgive you, but it's fair.
[past] Before my time. Just.
That's the sort of thing you think about on the plane, not in the car.`],
factAn: [0, .25, `I didn't know that. You learn something every race.
There's a pub quiz answer for you.
You've been saving that one up, haven't you?
And you said you never did your homework.
Remarkable. I'll be telling people that all week.
That one goes straight into my notebook.
Is there anything about this place you don't know?`],
/* ---------- overtaking ---------- */
pass: [0, .85, `{me} goes past {R}{at}! Up to {p}!
And that's the move! {me} takes {p} from {R}!
Through goes {me}{at}! {R} is beaten!
{me} dives past {R}! {p} now!
Lovely move{at}! {R} has to give up {p}!
{R} had no answer to that! {me} is {p}!
{me} makes it stick{at}! {p}!
Past {R} and gone! {p} for {me}!
That's {p}! {R} can only watch!
What a pass! {me} is ahead of {R}!
{me} picks off {R}{at}. Up into {p}.
Decisive from {me}! {R} drops behind!
{R} leaves the door ajar, and {me} walks through it!
The place changes hands{at}! {me} is {p}!
{me} won't wait any longer! {R} is passed!
[clean] Bold, clean and done! {p} for {me}!
Up goes {me}, down goes {R}! {p} now!
Another name off the list! {R} is behind, {me} is {p}!
{R} looks in the mirror, then looks ahead, and there's {me}!
Superb from {me}{at}! That's {p} on the road!
{me} finds a way round {R}. {p} now.
One moment it's {R}, the next it's {me}! {p}!
Goodbye {R}, hello {p}! {me} is on the move!
{me} squeezes by{at}, and {R} is a place worse off!
Done! {me} is ahead of {R}, and that's {p}!
There it is! {me} clears {R}{at}!
{me} gets by, and it's {p} now. {R} will want that back.
{R} has to let go of {p}! {me} takes it!
Forward goes {me}! {R} is the latest to lose out!
[wet] In all this water, {me} finds a way past {R}! {p}!
[wet] Through the spray comes {me}! {R} didn't see a thing! {p}!
[wet] {me} finds more grip than {R}{at}! Up to {p}!
[wet] Water flying everywhere, and {me} is past {R}!
[night] Under the floodlights, {me} goes past {R}! {p}!
[night] Out of the dark, past {R}, into {p}! {me} is on it tonight!`],
passTwo: [0, 1, `{n} cars in one go! {me} is up to {p}!
Not one, but {n}! {me} flies up to {p}!
{R} and {B} both beaten! {me} is {p}!
Oh, that's outrageous! {R} and {B} in one sweep!
{me} goes past {n} of them! {p}!
{R}, {B}, see you later! {me} is {p}!
Two for the price of one! {me} clears {R} and {B}!`],
passLead: [0, 1, `[led] {me} takes the lead! {R} is beaten!
For the lead of the race, and {me} is through! Out in front!
There's a new leader, and it's {me}!
{me} hits the front! What a moment!
[led] First place! {me} has done it! {R} drops to second!
The lead changes hands! {me} is in command!
[led] {R} led this race. Not any more! {me} is first!
And {me} is in front! Nobody ahead now but open road!`],
passPod: [0, .95, `Into the top three goes {me}! {R} is shuffled back!
{me} moves into {p}, and that's a podium place!
{p} for {me}! Podium places now, and {R} is behind!
That's a podium position! {me} is past {R}!
{me} climbs into {p}! The champagne's in sight!`],
passTen: [0, .85, `{me} is into the top ten! {R} is beaten!
That pass puts {me} in the top ten! {p}!
A top ten place for {me}, at the expense of {R}!
Into the top ten goes {me}! That was {R} losing out!
Hello, top ten! {me} is past {R} and in among them!`],
/* our driver gets by because the other one is in trouble */
passGift: [0, .75, `{R} gets it wrong, and {me} says thank you! {p}!
A mistake from {R}, and {me} is through. {p} now.
{R} runs into trouble, and {me} picks up {p}.
{me} doesn't need a second invitation! {R} slips up, and {p} changes hands!
{R} loses all that speed, and {me} sails by into {p}.
Trouble for {R}, opportunity for {me}. That's {p}.
A gift from {R}, gratefully accepted. {me} is {p}.`],
passGiftAn: [1, .3, `You still have to be there when they slip up. That's not luck.
Stay close and wait. Sooner or later somebody opens the door.
The easiest pass is the one the other driver makes for you.
Pressure does that. {R} was looking in the mirrors.`],
/* the leader has retired and our driver was second */
inheritLead: [0, .95, `The leader's out, and {me} inherits the lead!
{B} is out of the race! {me} leads!
Out goes {B}, and up into first place goes {me}!
Just like that, {me} is leading! {B} is out!
What a turn of events! {B} stops, and {me} is in front!`],
/* a car ahead has retired */
inherit: [0, .4, `That retirement moves {me} up to {p}.
One car fewer ahead. {me} inherits {p}.
And {me} profits from it. {p} now.
{p} for {me}, without lifting a finger.
That drops {p} place into the lap of {me}.
Bad luck for one, good news for {me}. {p} now.`],
passTow: [1, .45, `Sat in the slipstream, waited, then pulled out. Textbook.
That was all slipstream. Free speed, if you're brave enough to sit there.
See how close they were behind {R}? That tow made the move.
The hole in the air did the work. The timing was the clever part.
You let the car in front pull you along, then you say goodbye.
In the wake, out of the wake, and gone. Lovely to watch.
The car ahead does the hard work. The car behind collects the reward.
That's why nobody wants to lead down a long straight.
When the tow's that strong, defending becomes guesswork.`],
passDrs: [1, .45, `Open wing, and the pass is done before the braking zone. {R} was a sitting duck.
That's what the open wing is for. All that extra speed, and nothing {R} could do.
Get within a second, open the wing, go by. They make it look like a recipe.
Without the open wing that's half a chance. With it, it's a formality.
The wing did half of it. The other half was the exit of the corner before.`],
passBoost: [1, .45, `Saved the boost for the right moment, and it paid off.
That's what the boost is for. Press it, pass, move on.
The extra power made the difference against {R}.
Boost at just the right time. {R} had nothing to answer with.`],
passBrake: [1, .45, `That was done on the brakes. Later than {R}, and still under control.
{R} braked, and they didn't. Not yet, anyway.
The bravest part of the straight is the last bit of it. That's where that was won.
Nerves of steel into the braking zone. {R} blinked first.`],
passAn: [1, .4, `What I like is how early they made up their mind.
[clean] No drama, no contact. That's how you do it.
Half a car's width was on offer, and they took it.
Good judgement. Too early or too late and it isn't on.
They made it look simple. It really isn't.
Now don't look back. Head down, and build a gap.
A pass like that hurts the other driver twice. Once on the road and once in the head.
That's one. There are always more where that came from.
You can feel it from the seat when a move is on. That one was on.
Commit or don't bother. They committed.
{R} will be straight back in the slipstream. It isn't over yet.
Lovely. No hesitation at all.
[wet] In the wet that counts double. You pass where the others daren't go.
[wet] Off the usual line, onto the rough tarmac, and there's the grip. Clever.`],
again: [0, .85, `{me} gets the place straight back from {R}!
Right back at you! {me} is ahead of {R} again!
{me} wasn't having that! {p} is reclaimed from {R}!
Swapping places, these two! {me} is back in front of {R}!
{R} got ahead, but not for long! {me} is {p} again!
Anything {R} can do! {me} is back in front!
[wet] Back through the spray! {me} is ahead of {R} again!`],
lost: [0, .7, `{R} comes past{at}! {me} is down to {p}.
{R} gets the better of {me}. {p} now.
And {R} is through! {me} loses out{at}.
{me} can't hold off {R}. Down to {p}.
A place lost there. {R} goes ahead of {me}.
{R} sweeps by! {me} falls to {p}.
{R} spots the gap{at}, and takes it.
{me} is passed by {R}. That one will sting.
There goes {R}, and {me} drops to {p}.
{R} attacks, and it works! {p} now for {me}.
The door was open, and {R} didn't need asking twice.
{R} takes the place from {me}{at}.
{R} is ahead now. {me} has work to do from {p}.
Strong from {R}. {me} is demoted to {p}.
{R} finds a way through{at}. It's {p} now for {me}.
That's {R} gone by, and {me} is back to {p}.
{me} had it, and now {R} has it. Down to {p}.
Nothing {me} could do about that. {R} is through.
{R} makes it look easy, and {me} slips to {p}.
[wet] Out of the spray comes {R}, and {me} drops to {p}.
[wet] {R} has more grip{at}, and {me} loses the place.
[night] Out of the dark comes {R}! {me} is down to {p}.`],
lostAgain: [0, .8, `{R} hits back! {me} loses the place again.
Straight back comes {R}! What a scrap between these two!
{R} wasn't finished! Ahead of {me} once more!
It swings again! {R} retakes the place from {me}!
{R} says no! The place is gone again for {me}!`],
/* places lost because of an own mistake or a crash */
lostTrouble: [0, .7, `That trouble's expensive. {me} is down to {p}.
And the rivals stream past. {me} falls to {p}.
{n} lost in a matter of seconds. {me} is {p} now.
Time lost, places lost. {p} for {me}.
Cars go by left and right, and {me} rejoins the chase in {p}.
{n} gone, just like that. {p} for {me}.
The price of that one is {n}. {me} runs {p}.
A costly few seconds for {me}, now {p}.
The others don't wait. {me} is {p} now.`],
/* more than one car gets by without a mistake */
lostTwo: [0, .7, `{R} and {B} both get through! {me} is down to {p}.
Two places gone in one go! {R} and {B} are ahead now.
{me} loses out to {R} and to {B}. It's {p} now.
First {R}, then {B}. {me} drops to {p}.`],
lostLead: [0, .95, `The lead's gone! {R} takes over at the front!
{R} goes to the front! {me} is second!
A new leader, and it's {R}! {me} loses first place!
{me} is no longer in front! {R} leads!`],
lostAn: [1, .3, `Don't panic. Tuck in behind {R} and use the slipstream.
That's not the end of it. The tow works for them now.
Losing a place hurts less than losing your head. Stay close.
Now they can study {R} from the best seat in the house.
Get straight back into the slipstream. That's the answer.
You can lose a place and still win the fight. Stay with {R}.
Take a breath, then have a look at where {R} is slow.
A place is only borrowed. Go and ask for it back.
[wet] Let the spray of {R} settle, then look for a better bit of road.`],
/* ---------- the car on the road, corner by corner ---------- */
into: [0, .3, `{me} into {c}.
Here comes {me}, down to {c}.
{c} next for {me}.
[brake] Hard on the brakes for {c}.
[brake] Down the gears for {c} goes {me}.
[brake] {me} brakes for {c}.
[brake] And now {c}. Braking, turning, waiting.
[later] Lap {lap} for {me}, and {c} once again.
{dr} lines the car up for {c}.
{c} is coming up for {me}.
[fast] {dr} flicks the car into {c}.
[fast] No time to think at {c}. {dr} is there already.
[quali] {c}. Everything has to be right here.
[quali] {me} into {c}, hunting for every hundredth.
[wet] {c} in the wet. {me} goes in carefully.
[night] {me} dives from the light into {c}.`],
out: [0, .3, `Out of {c} comes {me}.
{dr} is through {c} and back on the power.
{c} is behind {me}. Next one, please.
Foot down out of {c}! Off goes {me}.
That's {c} done, and {dr} is on the throttle again.
{dr} fires the car out of {c}.
[long] Out of {c}, and now the long run. {me} goes up through the gears.
[wet] {dr} feeds in the power out of {c}. Gently does it.`],
/* our car stands somewhere and does not move */
standing: [0, .3, `{me} is standing still{at}, and the clock keeps running.
Still no movement from {me}.
{me} hasn't moved for a while now.
The number seven is parked{at}. That wasn't the plan.
Nothing's happening at the number seven car. It just stands there.
We're waiting for a sign of life from {me}.
The engine's running, the car isn't. {me} is stuck{at}.`],
standingAn: [1, .2, `Get it going again. There's nothing to win by looking at the scenery.
It doesn't matter how. Get back on the road and drive.
The longest seconds in the world, those are.
[race] The others won't come back for you. Go.
Nice place for a picnic. Wrong day for it.`],
/* ---------- fights ---------- */
battle: [0, .6, `{me} is all over the back of {R}. Just {g} in it.
{g} between {R} and {me}. This is on!
{me} has {R} in the crosshairs. The gap is {g}.
{R} is under real pressure now from {me}.
{me} is close enough to read the small print on that {R} car.
For {o}, it's {R} against {me}, split by {g}.
{R} knows exactly who's back there.
Here comes {me} again, {g} behind {R}.
{me} is hounding {R} for {o}.
{R} has a shadow, and it's {me}.
{g}! That's all that protects {R} from {me}.
{me} wants {o}, and {R} isn't giving it away.
Where will {me} try it? {R} is only {g} ahead.
The gap to {R}? {g}, not a blink more.
{me} is filling the mirrors of {R}.
This is getting interesting. {me} is {g} behind {R}.
{R} can't shake off {me}. Still only {g}.
Nose to tail, {R} and {me}, and {o} is the prize.
You couldn't slide a newspaper between {R} and {me}.
Patience or attack? {me} is {g} behind {R}, and has to decide.
[wet] {me} is {g} behind {R}, and looking for a way through the spray.
[wet] {R} and {me}, {g} apart, and neither of them can see much.
[night] Two cars under the lamps, {g} apart. {R} ahead, {me} behind.`],
battleAn: [1, .3, `Be patient here. {R} may make a mistake before you need to force one.
The trick is to be close on the exit, not on the entry.
Drop back half a length, get a cleaner exit, then attack.
I'd show the nose on one side and go down the other.
[dry] When you follow this closely, brake a touch earlier. You've got less air on the wings.
Don't follow {R} into the same mistake. Look past the car, at the road.
A move needs a plan two corners in advance.
You could try the outside. Longer way round, but a better exit.
Pressure's a weapon as well. {R} has to drive looking in the mirrors.
{g} is close enough. Now it's about choosing the moment.
Let {R} worry for a lap. Worried drivers brake early.
You don't need the whole door. Half a door will do.
Show the nose every lap, and one day {R} leaves a bit too much room.
[wet] Get out of the spray, half a car to the side. Then you see the gap.
[wet,!line] Try the outside. That's where the grip is today.`],
/* three cars together: C first, then R, then our driver */
train: [0, .5, `{C}, {R} and {me}, all in one breath.
Three cars, hardly a gap between them. {C}, {R}, then {me}.
There's a queue forming behind {C}. {R} first in line, then {me}.
{R} is looking at {C}, and {me} is looking at both of them.
Two targets in one straight line for {me}. {R}, and right in front, {C}.
{C} is holding up {R}, and {me} is enjoying every second of it.
If {R} makes a move on {C}, {me} will be right behind to pick up the pieces.`],
/* many cars close together */
pack: [0, .4, `{me} is right in the thick of it in {p}.
It's busy around {me}. Cars ahead, cars behind, no room to breathe.
{n} cars within a few seconds, and {me} is one of them.
What a pack this is. {me} is somewhere in the middle, {p}.
Nobody's getting away here. {me} is {p}, with a crowd for company.
They're running in a bunch, and {me} is {p} in the middle of it.`],
packAn: [1, .2, `In a pack like this, look two cars ahead, not one.
In a crowd you brake for the others, not for the corner.
The one who stays calm in the pack comes out of it two places higher.
You can't plan anything in a bunch like that. You just react, and quickly.
When they're this close, one lock-up and three of them change places.
[wet] A whole pack in the wet. You drive by ear, more or less.`],
press: [0, .6, `{R} is right behind {me}, {g} back.
Trouble in the mirrors for {me}. It's {R}, {g} behind.
{me} has company. {R} would love to be {p}.
{R} is pushing {me} hard. {g} between them.
{me} defends {p}, with {R} just {g} behind.
{R} is sniffing around the back of {me}.
Can {me} keep {R} behind? The gap is {g}.
{R} wants that place. {me} has just {g} in hand.
No breathing space for {me}. {R} is {g} away.
{me} feels the heat, with {R} {g} back.
Watch {R} here, right on the tail of {me}.
{R} is looking for a way past {me}.
The mirrors of {me} are full of {R}.
[wet] {R} is a dark shape in the spray behind {me}, {g} back.`],
pressAn: [1, .25, `Now hit every apex. {R} needs an invitation, so don't send one.
Get out of the corners well and {R} can't do a thing.
Defending is simple on paper. Be slow in the right places.
Keep some boost in the pocket for the straight.
One defensive move, then back to the line. No weaving about.
Don't drive in the mirrors. The road's in front.
Take the inside before {R} asks for it.
The best defence is a clean exit. Leave {R} with nothing but exhaust.
The car behind only has to be clever once. You have to be clever in every corner.
[wet] The car behind can't see your braking point. Brake early, and gently.`],
/* the one behind is close and the one ahead too */
sandwich: [0, .55, `{me} is the meat in the sandwich. {R} ahead, {B} behind.
Attack or defend? {me} has to do both, with {R} in front and {B} right behind.
{R} in front of the nose, {B} in the mirrors. Busy times for {me}.
Three cars, and {me} in the middle of them, between {R} and {B}.`],
side: [0, .8, `Side by side! {me} and {R}!
{me} and {R}, wheel to wheel!
They're level! {me} and {R}!
Neither will lift! {me} and {R} together!
Look at this! {me} and {R}, inches apart!
Door to door, {me} and {R}! Somebody has to give way!
{R} alongside {me}! This is wonderful racing!
Shoulder to shoulder they go, {me} and {R}!
{R} on the {side}, right next to {me}!
There's {R} on the {side} of {me}, and nobody's backing off!
{me} and {R}, side by side{at}! Hold your breath!
[wet] Side by side in the spray, {me} and {R}!
[wet] Two cars, two walls of water! {me} and {R}, wheel to wheel!`],
sideAn: [1, .35, `Leave a car's width. That's all anybody asks.
You don't look across. You feel that there's somebody there.
The one on the inside brakes later. The one on the outside drives faster. Take your pick.
This is the part I miss.
Two into one goes, if both of them behave.`],
tow: [0, .55, `{me} is tucked into the slipstream of {R}.
{me} rides in the wake of {R}. Here comes the speed.
Right in the tow of {R}, {me}, and that means free speed.
{R} is punching the hole in the air. {me} is enjoying the ride.
Slipstream for {dr}! Will it be enough to pull alongside {R}?
{me} drops in behind {R} and picks up free speed.
In the wake of {R}, {me} is being pulled along.
{me} hides behind {R}, waiting to pounce.
{R} pushes the air aside, and {me} slips through the hole.
{me} gets a tow from {R}, and the gap melts away.
Look at {me} close up behind {R}! That's the slipstream!
{R} does the work, {me} gets the ride.
[wet] {me} tucks in behind {R}, straight into the spray.`],
towAn: [1, .25, `The air behind that car's half asleep. You slip through it.
Stay in it as long as you dare, then pull out in one go.
The trick with a tow is not to brake too early when you leave it.
It pulls you along on the straight, and it robs you of grip in the corners.
You can feel it in the seat. The car stops fighting the wind.
{R} can see it coming and can't do much about it.`],
/* ---------- gaps ---------- */
closing: [0, .45, `{me} is reeling in {R}. It was {h}, now it's {g}.
The gap to {R} is coming down. {g} now.
{me} is quicker than {R}, no question. Down to {g}.
Bit by bit, {me} is catching {R}. {g} the gap.
{R} is being hunted down. {me} is {g} away and closing.
From {h} down to {g}. {me} is on the move.
{me} is eating into the advantage of {R}.
Have a look at the gap to {R}. {g}, and shrinking.
{me} smells blood. {R} is just {g} up the road.
{h} a moment ago, {g} now. {R} is coming back to {me}.
{R} is getting bigger and bigger in front of {me}.
[wet] {me} finds more grip than {R}. {h} has become {g}.`],
closeAn: [1, .2, `That's good pace. Keep the rhythm and {R} comes back to them.
No need for heroics. At this rate, the chance will come by itself.
You catch a car in the corners and pass it on the straight.
Catching is one thing. Passing {R} will be another.
That's the moment you start to enjoy it. You see a rear wing and you want it.
Don't rush the last bit. The closer you get, the harder it is.`],
losing: [0, .25, `{R} is edging away. The gap is {g} now.
{me} is losing touch with {R}. {g} the gap.
{R} is stretching out. It was {h}, it's now {g}.
The gap to {R} is growing. {g} at the moment.
{dr} needs to answer. {R} is {g} up the road.
Slowly but surely, {R} pulls clear of {me}.`],
loseAn: [1, .1, `They need a clean lap now, just to stop the bleeding.
Smooth it out. When you chase too hard you go slower.
A bit too much steering, perhaps. Let the car run on the exit.
Forget {R} for a moment. Get the next three corners right.
You don't get it back in one corner. A tenth here, a tenth there.`],
pulling: [0, .4, `{me} is pulling away from {R}. {g} the margin.
{R} is dropping back. {me} has {g} in hand.
Breathing space for {me}, {g} clear of {R}.
{me} has shaken off {R}. {g} between them.
The gap behind is growing, {g} back to {R}.
{R} can't live with this pace from {me}.`],
hunted: [0, .45, `{R} is catching {me}. It was {h}, now {g}.
Here comes {R}, only {g} behind {me} now.
{dr} should check the mirrors. {R} is closing, {g} back.
{R} has found some pace. The gap to {me} is down to {g}.
The cushion's shrinking. {R} is {g} behind {me}.
{R} has the scent of {me}. {g} and coming down.
{me} is being reeled in. {R} is {g} away.`],
/* ---------- the front of the race ---------- */
leader: [0, .3, `At the front, {L} leads {B} by {g}.
{L} is still in charge, {g} ahead of {B}.
{L} controls this race for now, with {B} {g} behind.
Up ahead, {L} is first and {B} second, {g} apart.
A look at the lead. {L} from {B}, and the gap is {g}.
{L} leads the way at {t}. {B} is the closest challenger.
{B} is chasing {L} for the lead, {g} behind.
The race leader is {L}, and {me} is {p}.
{L} out front, {me} {G} back in {p}.
{me} is {G} behind the leader, {L}.
{L} has the clean air. Everybody else has the view.
How far to the front? {me} is {G} off {L}.
[wet] {L} has a clear road and a clear view. {B} has neither.`],
chase: [0, .6, `Second place, and only {L} ahead of {me}. {g} the gap.
{dr} can see the lead. {L} is {g} ahead.
One car left to beat. {L}, {g} up the road.
{L} against {me}, for the win. {g} between them.
{me} is second, and hungry. {L} has {g} in hand.
Nobody but {L} stands between {me} and the lead.
The lead is {g} away for {me}.
[close] {L} must be able to hear {me} coming, {g} behind.`],
lead: [0, .45, `{me} leads, {g} clear of {R}.
Out in front, {me}. {R} is the nearest, {g} behind.
{me} is the race leader, with {g} over {R}.
Still {me} at the head of the field. {R} is second.
{me} has the lead and {g} to play with.
First place for {me}. {R} gives chase, {g} back.
{me} controls the race from the front. {R} is {g} away.
The whole field is behind {me}. {R} is closest.
{me} sets the pace and {R} has to follow.
{me} first, {R} second, and {g} between them.
[wet] {me} leads in the rain, {g} ahead of {R}.
[night] {me} leads the way through the night, {g} clear of {R}.`],
leadAn: [1, .15, `Leading is lonely. Nobody ahead to show you the braking points.
From the front, you decide the pace. That's a lovely place to be.
Now it's about rhythm. Same line, same braking point, every time.
No slipstream when you lead. The others behind can use yours.
You don't win it here. But you can certainly lose it here.
The hardest rival now is their own concentration.
When you lead, you start to hear noises. The car's fine. It's your nerves.
[wet] In the rain, the leader's the only one who can see. That's worth a lot.`],
newLead: [0, .7, `Change at the front! {L} takes the lead from {B}!
{L} is the new leader! {B} has been overtaken!
Up ahead, {L} has gone past {B} for first place!
We have a new leader. {L} is in front of {B}.
The lead has changed hands! {L} is first, {B} has to follow!`],
/* the leader has retired */
newLeadOut: [0, .75, `The leader's out! {L} takes over at the front!
{B} was leading, and now it's all over! {L} leads!
Heartbreak for {B}, and the lead goes to {L}!`],
frontFight: [0, .5, `It's tight at the front. {L} and {B}, only {g} apart.
{L} has {B} right behind. That lead is far from safe.
A fight for the lead up ahead. {B} is {g} behind {L}.
{B} is making life hard for {L} at the front.
Don't forget the leaders. {L} and {B} are split by {g}.`],
rivPass: [0, .6, `{R} goes past {B} for {o}!
Behind the leader, {R} takes {o} from {B}!
{R} is through on {B}! That's {o} for {R}.
A change in the order. {R} is up into {o}, ahead of {B}.
{B} loses {o} to {R}!
{R} finds a way past {B}. {o} changes hands.`],
/* places changing hands just ahead of our driver */
rivPassNear: [0, .5, `Just ahead of {me}, {R} goes past {B}.
{R} and {B} swap places, right in front of {me}.
{B} loses out to {R}, and {me} has a front row seat.
There's a move up ahead! {R} is past {B}, and that makes {B} the next target.
{R} clears {B}. {me} will have been watching that closely.`],
order: [0, .15, `The top three, {L}, {B} and {C}.
Let's run through it. {L}, {B}, {C}, and {me} in {p}.
{L} first, {B} second, {C} third.
The podium places right now belong to {L}, {B} and {C}.
{L} leads from {B}, with {C} in third.`],
place: [0, .2, `{me} is {p}, {left}.
{p} for {me}, {left}.
We're on lap {lap}, with {me} in {p}.
{p} for {me} at the moment, with {R} the next target.
Next on the list for {me} is {R}, {g} ahead.
{me} sits between {R} and {B} in {p}.
{R} ahead, {B} behind. That's the world of {me} right now.
[!same] {me} started {q}, and is now {p}.
[same] {me} started {q}, and is still {p}.
If you've just joined us, {me} is {p}, on lap {lap} of {total}.
Still plenty to do for {me} in {p}. {R} is {g} up the road.
{me} is {p} of {cars} right now.
[wet] {me} splashes round in {p}, {g} behind {R}.
[night] {p} under the floodlights for {me}, with {R} next on the list.`],
gained: [1, .25, `From {q} to {p}. That's a strong drive so far.
{n} up on the grid position. I'd have signed for that before the start.
They started {q}. Now look at them, {p}.
{n} better off than at the start. The work's paying off.
{p}, after starting {q}. That's what you come here for.`],
fell: [1, .1, `They started {q}. {p} isn't what they came for, but there's time.
{n} down on the grid position. A calm lap would do wonders.
It has slipped a little. {q} on the grid, {p} now.
They've been better placed than this today. No reason they can't be again.`],
/* ---------- a comeback ---------- */
comeback: [0, .65, `{low} at one point, {p} now! What a recovery from {me}!
{me} was down in {low}. Look at this, {p}!
From {low} back up to {p}! {me} won't lie down!
You might have written off {me} in {low}. That would have been a mistake. {p} and climbing!
This is turning into a real comeback! {me} is up to {p}!
{n} won back since the low point! {me} is {p}!
Remember where {me} was? {low}! It's {p} now!
The fightback goes on. {me} is {p}, after running {low}.
One by one, {me} is putting it right. {low} has become {p}.
Don't look away from {me}! {low} not so long ago, {p} now!
{me} refuses to have a bad day. {low} has turned into {p}.
Up through the field comes {me}! {p}, and it was {low}!
Rescue mission, stage two. From {low} to {p}, and {me} isn't finished.
They fall, they get up, they go again. {me} is {p}!
[wet] The rain suits {me}! {low} at one point, {p} now!`],
comebackAn: [1, .3, `That's character. Anybody can drive fast in front.
They didn't panic, they just got on with it. That's how you come back.
The best drives don't always end on the podium.
It's easy to be angry. It's hard to be quick. This is quick.
From {low} to {p}. I'd be proud of that one already.
Once you've passed three, the fourth one sees you coming.
You only find out how good somebody is when it goes wrong first.
Every place back is worth two in the head.`],
/* ---------- nobody near ---------- */
alone: [0, .15, `{me} is all alone in {p}. {g} to the car ahead, {h} to the one behind.
It's a lonely race for {me} at the moment.
Nobody in the mirrors, nobody up the road. Just {me} and {t}.
{dr} could wave to the grandstands. There's nobody else around.
{p} for {me}, with a lot of empty road on both sides.
{me} is running in no man's land. {g} ahead, {h} behind.
Quiet times for {me}. The nearest car is {near} away.
No one to chase, no one to fear. {me} is on a solo tour of {t}.
If {me} wants company, {R} is {g} up the road.
The others are out of sight. {me} runs {p}, all alone.
You could fit a small town into the gap around {me}.
A solitary {p} for {me}, and the engine for company.
[wet] No spray in front, nobody behind. Just {me} and the rain.`],
aloneAn: [1, .1, `Nobody close ahead, nobody close behind. This is where you find lap time.
A lonely spell. Use it, and settle into a rhythm.
With clear road like this, there's no excuse for a missed apex.
Clean air, open road. It's them against the stopwatch for now.
This is when the mind starts to wander. Did I leave the oven on? Don't let it.
Set yourself a target. A tenth a lap, and suddenly somebody appears in front.
It's harder than fighting, driving alone. Nobody keeps you awake.
A race can turn round in one lap. Be ready when it does.`],
/* ---------- driving ---------- */
boost: [0, .6, `{dr} hits the boost!
There goes the boost for {me}!
Extra power now for {me}!
{dr} presses the button, and the car leaps forward!
Boost deployed by {me}! Hear that thing sing!
{dr} is spending energy now.
On goes the boost! {me} means business!
{dr} reaches for the extra horsepower!
Full power, plus a little more, from {me}!`],
boostAn: [1, .2, `Good place to use it. The earlier on the straight, the more it gives.
It only comes back slowly, unless you brake.
Braking recharges it. Every heavy stop puts some energy back.
Spend it on the exit, not at the end of the straight.`],
empty: [1, .2, `The boost's used up. It needs some braking zones to recover.
That's the battery drained. Time to harvest.
Nothing left in the boost for now. Patience.
The energy's all gone. It fills up again under braking.`],
ready: [1, .15, `The boost is fully charged, and still unused. A nice card to hold.
There's a full boost waiting there. Somebody should tell them.
Full energy on board. I'd use it on the next long straight.
All that boost, sitting there doing nothing. Press it!`],
late: [0, .7, `Late on the brakes{at}, and {me} gets away with it!
Oh, that was deep into the braking zone! Bold from {me}!
{me} brakes so late{at}! Held it, though!
How late was that? {dr} leaves the braking to the very last moment!
{me} arrives{at} with a lot of speed, and somehow makes it work!
Brave on the brakes, that was. {me} gets away with it!`],
wide: [0, .65, `{me} runs wide{at}!
Oh, wide goes {me}{at}! Time lost there!
{me} is off the track{at}!
[out] Too much speed{at}, and {me} slides off the road!
A mistake from {me}{at}! Over the edge of the track!
{me} misses the line{at} and runs wide!
Off the circuit goes {me}!
{me} needs more road than there is{at}!
{me} drops two wheels over the edge, and then the other two!
[wet] No grip at all{at}, and {me} slides off the road!
[wet] The road's like ice{at}, and {me} slides wide!`],
grass: [0, .75, `{me} is on the grass{at}!
{me} is mowing the lawn now!
Onto the green stuff goes {me}!
{me} is bouncing across the grass!
Grass everywhere! {me} is fighting to get back on the road!
There's no grip out there! {me} is on the grass!
{me} goes for a walk in the park{at}!
[wet] Wet grass, and {me} is skating across it!`],
gravel: [0, .75, `{me} is in the gravel{at}!
Stones flying everywhere! {me} is ploughing through the gravel!
Into the gravel goes {me}! Keep the wheels turning!
The gravel's got hold of {me}! That costs a lot of speed!`],
wideAn: [1, .15, `[out] Turned in too late, and then there's only one way to go.
Slower in would have been quicker out. An old rule, still true.
If the car won't turn, ease the throttle first. More steering doesn't help.
[out] That's the price of a few extra metres before braking.
Greedy, that one. The corner always has the last word.
Now breathe. One mistake mustn't become two.
Everyone does it once. The trick is not to do it at the same place next lap.
[wet] In the wet the road ends sooner than you think.`],
slow: [0, .6, `{me} is crawling! Almost at a standstill!
{me} has nearly stopped! This is costing a fortune!
All the speed is gone for {me}!
Drama for {me}, barely moving out there!
{me} is down to walking pace!`],
wrong: [0, .8, `{me} is facing the wrong way!
Oh no, {me} has turned right around!
{me} is pointing backwards! Careful!
A spin for {me}! The car's looking back at where it came from!`],
back: [0, .4, `{me} is back up to speed.
Good recovery from {me}, rolling again.
And {me} gets going again. Phew.
{me} is back on the pace after that scare.
Up through the gears once more goes {me}.`],
reset: [0, .3, `{me} is put back on the track, and rejoins.
The car's back on the road. {me} starts to rebuild the speed.
{me} is returned to the circuit. On we go.
Back on the black stuff, {me} gets going again.`],
clean: [1, .2, `Not a wheel out of place for over a minute. That's class.
This is tidy driving. Every corner looks like the one before.
No mistakes, no wobbles. They're in a lovely groove.
What impresses me is how calm it all looks.
Smooth hands, smooth car. That's how you go fast.
I haven't seen a mistake for quite a while now.
You can tell when a driver trusts the car. This is it.
Clean, clean, clean. Keep it exactly like that.
[wet] Not one slide in all this rain. That's class.`],
speed: [0, .5, `{kmh} kilometres an hour for {me}!
Flat out! {me} is doing {kmh} kilometres an hour!
{kmh} on the speed trap for {me}!
Hold on tight, that's {kmh} kilometres an hour!
{dr} stretches the legs of this car. {kmh} kilometres an hour!`],
/* ---------- laps ---------- */
lapRecord: [0, .75, `{time}! That's the best lap {me} has ever done here!
A personal best for {me}! {time}!
{me} crosses the line, and it's a new best, {time}!
New benchmark at {t} for {me}! {time}!
{time}! {me} has never been quicker around here!`],
lapFirst: [0, .4, `The first lap's on the board. {time} for {me}.
{time} for {me}, a first time to beat.
We have a reference now. {time} for {me}.
That's the opening lap done. {time} on the clock.`],
lapQuick: [0, .65, `Fastest lap of the race so far! {time} for {me}!
{me} goes quickest of anyone! {time}!
Nobody has lapped faster today than {me}! {time}!
The stopwatch loves {me}! {time}, fastest of the race!`],
lapFlying: [0, .35, `{time} for {me}. That's the first lap at full speed.
The first flying lap is in, {time} for {me}.
{time}. Now we have a proper lap time from {me}.
{me} is into a rhythm now. {time} for that lap.
With the start out of the way, it's {time} for {me}.`],
lapBetter: [0, .45, `{time} that time for {me}. That's better by {d}.
{me} finds {d} on that lap. {time}.
Quicker! {time} for {me}, an improvement of {d}.
{d} faster than the lap before. {me} is building nicely.
Down comes the lap time for {me}. {time}.`],
lapWorse: [0, .2, `{time} for {me}. Slower than last time by {d}.
{me} drops {d} on that lap.
Not the best lap from {me}. {time}.
{time} there. {me} lost {d} compared with the lap before.`],
lapSame: [0, .25, `{time} for {me}. Almost identical to the last one.
Like clockwork. {time} for {me}, a copy of the lap before.
Consistent stuff from {me}. {time} again, give or take.`],
lapOne: [0, .35, `One lap done, and {me} is {p}.
That's the opening lap complete, {me} in {p}.
Lap one is in the books, with {me} in {p}.
Across the line for the first time, {me} is {p}.
The first lap's over, and {me} comes round {p}.
[wet] One lap done in these conditions, and {me} is {p}.
[night] The first lap under the lights is done, {me} in {p}.`],
lapClean: [1, .25, `And not one mistake on that lap. Very tidy.
A clean lap from start to finish. Those are worth gold.
No trips over the edge, no contact. Proper driving.
That lap had no loose ends at all.
[wet] A lap like that in the rain is worth two in the dry.`],
lapDirty: [1, .1, `There was a mistake in that lap, so there's more to come.
Take away the error, and that's a much better lap.
The speed's there. Now they need to stay on the road.`],
rivalQuick: [0, .45, `Fastest lap of the race goes to {R}. {time}.
{R} is flying. {time}, the quickest lap so far.
The best lap of the race now belongs to {R}, {time}.`],
up: [0, .45, `{me} is up by {d} on their best lap of the session!
Quicker so far! {me} is {d} ahead of their own best!
This is a good one. {d} up for {me}.
{me} is on a flyer, {d} to the good!
{d} up at this point! Keep it together now!
The clock likes this lap. {me} gains {d} so far.`],
down: [0, .2, `{me} is {d} down on their best lap here.
This lap's a little slower, by {d} so far.
{d} to find for {me} on this lap.
{me} trails their own best by {d}.
Not quite on it this time. {me} is {d} off their best.`],
half: [0, .4, `We're halfway through this race, and {me} is {p}.
Half distance, with {me} in {p}.
That's the halfway point. {L} leads, {me} is {p}.
Half the race is run. {me} holds {p}.
Halfway home at {t}, and {me} is {p}.
[wet] Half distance on a wet road, and {me} is {p}.`],
halfLead: [0, .5, `Halfway, and {me} is leading this race!
Half distance, and it's {me} in front!
Half the race is done, and {me} leads. Can they hold on?`],
toGo: [0, .35, `{togo} to go. {me} is {p}.
Across the line again, and there are {togo} left.
{togo} to go at {t}.
{me} starts lap {lap} in {p}.
Lap {lap} now for {me}, still in {p}.`],
/* ---------- the last lap ---------- */
last: [0, .8, `This is it, the final lap! {me} is {p}!
Last lap at {t}! {me} in {p}!
One lap to go! {me} runs {p}!
Final lap, and {me} is {p}. Everything on the table now!
Into the last lap! {me} has one more chance to improve on {p}!
Just one more lap. {me} is {p}, and there's nothing left to save.
The last time round for {me}, in {p}! Make it count!
Here's the final lap at {t}! {p} for {me}, and every metre matters now!
One lap! That's all that's left for {me}, in {p}!
{me} begins the last lap in {p}! Now or never!
Down to the final lap. {me} is {p}, and somebody's going to be disappointed.
Everything left in the car goes into this lap! {me} is {p}!
[wet] One more lap of this! {me} is {p}, and nobody out there is dry!
[night] The last lap of the night! {me} is {p}!`],
lastLead: [0, .95, `The final lap, and {me} leads! One more, just one more!
Last lap! {me} is one lap away from victory!
{me} starts the last lap in the lead! Can they bring it home?
One lap to go, and it's {me} in front!
{me} leads, and there's one lap left! Don't breathe!
The last lap at {t}, and nobody's ahead of {me}!
[wet] One more lap in the rain, and {me} leads! Hands steady now!`],
lastAn: [1, .35, `Use everything now. There's no point finishing with a full boost.
Now you think only about the next corner. Not about the flag.
Same braking points as before. This is no time for experiments.
If you've been saving a move, now's the time.
This is where the pulse goes up and the hands must stay quiet.
You hear every little noise the car makes on a last lap.
Everything hurts by now, and nobody feels it.
The last lap's over in a blink when you're chasing. It lasts an hour when you're being chased.
Half of them will try something silly now. Watch the mirrors.`],
/* a fight on the last lap */
lastFight: [0, .8, `Last lap, and {me} is only {g} behind {R}! There's still time!
{R} has to survive one more lap with {me} on the gearbox!
One lap left, {g} between {R} and {me}! This isn't settled!
{o} is still up for grabs on the last lap! {R} and {me}, {g} apart!
It all comes down to this lap for {R} and {me}!`],
run: [0, .8, `They're nearly home! {me} is {p}!
Just a few hundred metres left for {me}, in {p}!
The finish is coming up! {me} is on the way to {p}!
Here comes the end of the race! {me} is {p}!
{me} can almost touch the line now! {p}!
[wet] Through the spray to the finish! {me} is {p}!`],
runLead: [0, 1, `{me} is nearly there! The win is a few hundred metres away!
Here comes the flag! {me} is heading for victory!
{me} leads, and the finish is in sight!
Keep it straight, keep it clean! {me} is about to win this!`],
runFight: [0, .95, `It isn't over! {R} is right there with {me}!
{me} and {R}, a sprint to the flag!
Who gets there first? {me} or {R}? They're together!
This goes down to the line! {me} against {R}!
[inch] A few hundred metres left, and hardly a car's length between {me} and {R}!
{me} and {R}, neck and neck to the finish!
Hold on to something! {me} and {R}, and the line's coming up!
Nobody lifts now! {me} or {R}, it's anybody's!
A photo finish on the way! {R} and {me} are glued together!
All that racing, and it comes down to the last straight! {me} against {R}!
Flat out for the flag! {me}! {R}! Who wants it more?`],
/* ---------- the flag ---------- */
win: [0, 1, `{me} wins at {t}! What a drive!
Victory! {me} wins the race at {t}!
There's the flag! {me} is the winner at {t}!
{me} has done it! First across the line!
It's a win for {me}! From {q} on the grid to the top step!
The race belongs to {me}! A brilliant victory!
Nobody could stop them! {me} wins at {t}!
First place! {me} conquers {t}!
[wet] In the rain, on a day for the brave, {me} wins at {t}!
[night] {me} lights up the night! Victory at {t}!`],
second: [0, .85, `{me} takes second place! Beaten only by {W}!
Second for {me}! A superb result at {t}!
{W} wins, but {me} is right up there in second!
So close to the top! {me} finishes second behind {W}!
A podium for {me}! Second at {t}!
[wet] Second place in all that rain! What a drive from {me}!`],
third: [0, .85, `{me} finishes third! That's a podium!
Third place for {me}! On the podium at {t}!
{me} grabs the last spot on the podium!
There's the flag, and {me} is third! What a result!
Champagne for {me}! Third at {t}!
[wet] A podium in the rain! {me} is third at {t}!`],
low: [0, .5, `{me} comes home {p} at {t}.
The flag's out, and {me} finishes {p}.
{p} at the finish for {me}.
Across the line goes {me}, {p} today.
It ends in {p} for {me} at {t}.
{me} brings it home in {p}.
That's the race done for {me}, {p} in the end.
The chequered flag for {me}, in {p}.
[wet] {me} brings it home in {p}, soaked to the skin.
[night] The flag falls under the floodlights, and {me} is {p}.`],
closeWin: [0, .85, `Just {g} ahead of {R} at the line! My heart!
{R} was only {g} behind! That close!
{g}! That's all it was, back to {R}!
{me} holds off {R} by {g}! Unbelievable!
You could have thrown a blanket over the pair of them! {g} between {me} and {R}!
{R} ran out of laps! {g} short at the line!`],
closeLoss: [0, .7, `{g} behind {R} at the line. One more corner and it might have been different.
Only {g} short of {R}. So little in it!
{me} misses {R} by {g}! What a finish!
So close! {R} hangs on by {g}!
{g}! That's what separates {me} from {R} after all that!
[inch] {R} gets there first, by a nose! {g} at the flag!`],
closeAnW: [1, .4, `I'd like to see that again, please. In slow motion, and sitting down.
I've seen bigger gaps in a queue for coffee.
[inch] That's a whole race, decided by the length of a car.
Did you breathe on that last lap? I didn't.
{g}. You blink, and you've missed who won it.
Every tidy corner exit of the whole race was in that gap.`],
closeAnL: [1, .3, `That'll keep them awake tonight.
Somewhere on that last lap there was a metre too much. That was the metre.
You go through it in your head for a week. Every corner.
Hats off to both. That was proper racing to the line.
One tidier exit and it goes the other way. That's how thin it is.
It hurts now. Tomorrow they'll smile about it.`],
finGain: [1, .3, `Started {q}, finished {p}. That's a proper day's work.
[many] {n} made up from the grid. You can't ask for much more.
[many] From {q} to {p}. Every one of those places was earned.
[many] {q} on the grid, {p} at the flag. I'd frame that result.
[!many] Started {q}, finished {p}. A step forward is a step forward.
[!many] {p}, from {q} on the grid. Quietly done, and well done.`],
finLoss: [1, .1, `Started {q}, finished {p}. There's speed to be found, and they know where.
Not the result they wanted. But the next race always starts at zero.
A tough one. Tidy up the mistakes and it looks very different.`],
finSame: [1, .15, `Started {q}, finished {p}. Fair reflection of the race, I think.
The same place as on the grid. Solid, but there's more in it.`],
winBig: [1, .4, `{g} clear of {R}. That wasn't a race, that was a statement.
{g} to spare over {R}. Total control.
{R} was {g} behind at the flag. Nobody got near them.`],
/* our driver has retired and somebody else wins */
winnerOut: [0, .5, `{W} wins the race at {t}.
The flag falls for {W}. Victory at {t}.
And {W} takes the win. Well deserved.
{W} is first across the line at {t}.
The winner today is {W}.`],
winner: [0, .55, `{W} wins the race! {me} is still running, in {p}.
The flag falls for {W}, the winner today. {me} is {p}.
Victory for {W} up ahead. {me} has a little way to go, in {p}.
{W} takes the win at {t}.
Up at the front it's all over. {W} wins. {me} still has work to do in {p}.
[wet] {W} wins in the rain! {me} is still out there, in {p}.`],
finTime: [0, .2, `The race time for {me} is {time}.
{time} is the total for {me} today.`],
outro: [0, .3, `Thank you for watching at {t}. See you at the next one.
That's all from {t}. What a day for racing.
From all of us at {t}, goodbye for now.
The engines go quiet at {t}. Until next time.
And that wraps up {t}. Same again soon?
[wet] That's all from a soaking wet {t}. Drive home carefully.
[night] That's all from {t}. Good night, everybody.`],
outroAn: [1, .2, `I need a cup of tea after that one.
I enjoyed that. When's the next race?
Good fun, that. My voice needs a rest now.
I could watch that all over again.
[wet] Right. Where did I leave that umbrella?`],
/* ---------- the corner that comes next ---------- */
hairpin: [1, .15, `{c} next, a tight one. Brake in a straight line and wait for the exit.
Here comes {c}, a hairpin. Turn in late, get the power down early.
Slow hands for {c}. Rush the entry and the exit's ruined.
{c} is all about patience. Slow in, and let the car rotate.
At {c}, a wide entry opens up the whole corner.
[race] Hard on the brakes for {c}. Good spot for an overtake as well.
[long] Get {c} right and you carry it down the whole straight after it.`],
slowc: [1, .1, `{c} coming up, a slow {dir}. Exit speed matters more than entry.
Next is {c}. Get the braking done early and squeeze the throttle.
For {c} you want a late apex. It straightens the way out.
Down the gears for {c}. Don't touch the throttle too soon.
{c} is slow, but there's plenty of time hiding in it.
[dry] A slow {dir} next, {c}. Kiss the inside kerb and let it run out.`],
midc: [1, .1, `{c} is a {dir} where you carry speed. Brake lightly, turn once.
A medium-speed {dir} next. One clean turn of the wheel, no corrections.
{c} now. Trust the grip and lean on the car.
Into {c}, release the brake gently as you turn. That helps the nose bite.
{c} rewards a smooth line. The less steering, the more speed.
For {c}, look at the exit before you've reached the apex.`],
fastc: [1, .2, `{c} is a quick one. A small lift, small hands, and through.
Fast {dir} coming up. The downforce holds you, if you believe in it.
Here's {c}. The faster you go, the more the wings push you down.
[dry] {c} is where the brave make their time.
Big speed through {c}. Turn in early and let the car flow.
Don't brake in the middle of {c}. Set the speed before, then commit.`],
flat: [1, .2, `[dry] {c} is flat out in a car like this. Barely a corner at all.
[dry] No lift needed for {c}. Foot down, quiet hands.
[dry] Full throttle through {c}. It only looks scary.`],
chicane: [1, .15, `Quick change of direction next at {c}. Give up the first part, win the second.
{c} comes in two parts. The second one decides your speed.
Left and right in quick succession here. Rhythm beats bravery.
[dry] At {c}, use the kerbs, but don't climb over them.
Through {c}, think of it as one line, not two corners.
[wet] Keep off the kerbs at {c}. When they're wet they throw you straight off.`],
straight: [1, .15, `A long straight here. Straighten the wheel, every bit of steering costs speed.
Now the car can breathe. A long run down to {c}.
[race] Long way to the next braking point. A slipstream here is worth gold.
Look far ahead on this straight and pick your marker for {c}.
This is where good exits get rewarded, all the way down to {c}.`],
climb: [1, .1, `Uphill here. The climb helps you brake, so you can go in deeper.
The road climbs now, and the engine has to work for it.
Uphill, so the car sits into the road. Lovely grip here.`],
descend: [1, .1, `Downhill here. The car wants to run on, so brake a touch earlier.
The road drops away here. The brakes have more to do.
Going downhill, the front does all the work. Be gentle with it.`],
/* ---------- small talk ---------- */
talk: [1, .1, `People think speed comes from the straights. It comes from the corners before them.
One smooth steering movement beats three small ones.
The eyes lead, the hands follow. Always look where you want to end up.
The best laps never feel fast. They feel easy.
You brake in a straight line, because a tyre can only do one job really well.
The quickest way through a corner uses the whole width of the road.
[dry] Outside, inside, outside. The oldest line in racing, and still the best.
Every metre you get on the throttle earlier, you carry down the whole straight.
A driver who saws at the wheel is asking the front tyres for a favour too many.
Those wings do nothing at walking pace, but at speed they glue the car down.
Racing is ninety per cent concentration. The other ten is also concentration.
You never win a race at one corner, but you can lose it at any of them.
Listen to the engine note. You can hear who gets on the power first.
Braking later gains you a metre. A better exit gains you ten.
A good driver remembers the last corner. A great one's already in the next.
[dry] Kerbs are there to be used, politely.
If in doubt, wait a heartbeat longer before turning in.
The car talks to you through the seat. You need quiet hands to hear it.
Lap time is a chain of small habits. Get the habits right.
There's no secret button for speed. Except the boost one, of course.
At full speed there's enough downforce to drive on the ceiling. I've never met a volunteer.
Hold the wheel like a bird. Firm enough so it stays, soft enough so it lives.
I used to talk to the car. It never answered, but it drove better.
The slower your hands, the faster the car. It took me ten years to believe that.`],
talkRace: [1, .15, `[hunt] The slipstream works from a good few car lengths back, so stay close.
[crowd] In a pack like this, survival comes first and glory second.
[hunt] Overtaking starts one corner before everybody expects it.
Races are won by the driver who's still there at the end.
Every driver out there has a favourite corner. Find out which one, and attack somewhere else.
It only takes one small mistake to turn this order upside down.
The order on lap one tells you little. The order at the flag tells you everything.
[crowd] You remember who gave you room and who didn't. Everybody does.
[crowd] Never fight two cars at once. Pick one, deal with it, then the next.
The mirrors are tiny and they shake. Half the time you see a colour, not a car.`],
talkFree: [1, .1, `With no traffic, you can try a different line every lap.
Pick one corner per lap and work on just that one.
Free running is the best teacher there is.
Try braking a little earlier than you want to. It's often quicker.
Nobody to fight today, only the voice in your own head.
Build it up slowly. The speed comes when you stop chasing it.
A quiet circuit is a gift. Use it to learn the rhythm.
Don't judge a lap before the line. Every corner counts.
The mind's quickest when it's relaxed. Drop the shoulders.`],
freeAlone: [0, .15, `{dr} is working through lap {lap} now.
Lap {lap} for {me}, and the rhythm's coming.
{dr} threads the car through another lap of {t}.
All eyes on {me} at {t}. Well, there's nobody else out there.
Lap {lap} at {t}, and {me} keeps on pushing.
Best lap so far today, {best}. Can {me} beat that?
The target for {me} is {best}, set earlier in this session.`],
/* ---------- rain comes, stays and goes ---------- */
rainUp: [0, .45, `The rain's getting heavier at {t}.
It's coming down harder now.
As if it wasn't wet enough. The rain's picking up.
More rain now, and plenty of it. This is getting serious.
The sky isn't finished with us. The rain's building again.
The drops are bouncing off the road. That's heavier rain.
Harder and harder it falls at {t}.
The weather's turning against them. More water by the minute.
The rain has moved up a gear.
Whatever grip there was is being washed away. It's raining harder.
You can hear it on the roof of our box. The rain's getting worse.
Here comes the next wave of rain at {t}.`],
rainUpAn: [1, .15, `Every lap is a new circuit now. What worked last time won't work this time.
Add ten metres to every braking point. Then add another ten.
Watch the low spots. That's where the water collects first.
When it builds up like this, look for the patches that don't shine.
[race] Back off a touch now, and you gain on everybody who doesn't.
A tyre can only clear so much water. After that, the car's a boat.
The steering goes light before the car goes sideways. Listen to your hands.
There's no shame in lifting. There's plenty in the barrier.`],
rainStart: [0, .5, `Rain! The first drops are falling at {t}!
And here comes the rain at {t}!
It's starting to rain. That changes everything.
Drops on the visors at {t}. The rain has arrived.
We've got rain! Now it gets interesting.
The weather joins in at {t}. It's raining!`],
rainDown: [0, .3, `The rain's easing off a little.
Not as much water coming down now.
The worst of the rain may be over, for now.
A bit less rain, a bit more to see. It's backing off.
The drops are getting smaller at {t}.
The rain's losing interest. Good news for everyone out there.
[drizzle] It's only a drizzle now.
[day] A lighter patch of sky over {t}, and less rain coming out of it.
Somebody's turning the tap down. The rain's easing.
Fewer drops, same wet road. The rain's getting lighter at {t}.
It hasn't stopped, but it has slowed down. Less rain now.`],
rainDownAn: [1, .15, `Less rain doesn't mean more grip. Not yet. The road needs a few laps.
The water on the road is always the last to leave.
Now it's about finding out, corner by corner, how much has come back.
This is when you get greedy, and this is when it bites.
Try a little more on the exits first. If it slides there, you've time to catch it.
[race] The moment the spray thins out, the overtaking starts.`],
rainStop: [0, .55, `The rain has stopped! Now the road has to do the rest.
[wet] And that's the rain gone. The track's still soaked, though.
No more rain at {t}. Let's see how quickly it dries.
[day] The umbrellas are coming down. The rain's over.
It has stopped raining. From here on, it should get quicker with every lap.
The clouds have finally run out of water.
[wet] Rain over, road still wet. This is the interesting part.
The last drops have fallen, for now.
[wet] Dry air over {t} at last. The tarmac's still dark and shiny.
That's it, no more rain. The visors can finally clear.
The sky has had enough. The drivers haven't.
Rain? What rain? It's over, and {t} can start to dry.`],
rainStopAn: [1, .2, `Now look for the grey patches. Grey means grip.
[race] The road dries where the cars drive. Follow the tracks of the others.
From now on the brave ones brake a metre later every lap.
[big] {cars} cars are very good at drying a road.
Don't get greedy. One wheel on the wet part and you're a passenger.
The grip comes back corner by corner, not all at once.
[grooved] Those rain tyres will get hot now. Drive through the wet bits on the straight and they'll thank you.
It's a guessing game now, and you have to guess again on every lap.`],
drying: [0, .25, `There's a hint of a dry line out there.
The racing line's starting to dry.
[race] The cars are sweeping the water off the line, lap by lap.
It's changing colour out there. From black to grey, very slowly.
[race] Less and less water where the cars run.
You can just make out a lighter strip on the road. That's where the grip is.
The road's giving something back. The racing line is drying.
Bit by bit, the tarmac's coming back at {t}.
The line's beginning to show. Still damp, but better every lap.
[!rain] No rain, and a bit of help from {cars} hot cars. The road's drying.
Corner by corner, the water's leaving the racing line.
[race] Every car that goes by takes a little water with it.`],
dryLine: [0, .35, `There's a proper dry line now, one car wide.
A ribbon of dry tarmac, and wet road on both sides of it.
Step off that dry line and you're on ice.
[race] The line's dry, the rest isn't. Overtaking means getting your feet wet.
Look at that, a clear dry line at {t}.
A narrow road inside a wide one. That's the dry line.
You could draw the racing line with a pencil now. It's the only dry part.
[!rain] The grey strip's getting wider, and the lap times are getting shorter.
On the line, almost dry. Off the line, still a swamp.
The dry line's there for everybody to see. The trick is to stay on it.
[race] One line, one car wide. Everybody wants it, and only one can have it.
A dry strip, a wet world. That's {t} at the moment.`],
dryLineAn: [1, .15, `Stay on the grey strip and you can brake nearly as late as in the dry.
[race] To pass somebody you have to leave the dry line. That takes nerve.
[grooved] Rain tyres like it cool and wet. On a dry line they start to cook.
[race] The line's only one car wide, so pick your moment.
One wheel on the wet half under braking, and it pulls you round.
[!rain] Every lap it gets a little wider, and a little quicker.
[race] The car in front has the dry bit. So you go where it's wet, and you hope.
[race] Look where the others have been. The tyre marks tell you where it's dry.
The kerbs dry last. Leave them alone for now.`],
dryAgain: [0, .35, `The road's as good as dry again. Off they go at full speed.
Dry line, dry kerbs, dry visors. It's a normal race again, or very nearly.
No more shine on the road. {t} has dried out, give or take a puddle.
The rain's only a memory now. It's practically dry out there.
From soaked to dry in one race. {t} has shown them everything today.`],
/* ---------- standing water ---------- */
puddle: [0, .75, `{me} hits the standing water{at}! The car's floating!
Aquaplaning! {dr} is a passenger for a moment!
Straight through a puddle{at}! Hold on, number seven!
The water grabs the car{at}, and {dr} hangs on!
Water everywhere{at}, and {me} goes skating!
That's a deep one{at}! {me} goes light!
{me} finds a puddle{at}, and the steering goes dead!
Splash! {me} is through the standing water{at}!
For a moment there, those wheels weren't touching the road!
{me} skims across the water{at}!
A big puddle{at}, and {me} goes right through the middle of it!
Whoa! {me} is surfing{at}!
There's a lake{at}, and {me} has just found it!
{me} hits the water{at}, and it hits back!`],
puddleAn: [1, .2, `When it floats, do nothing. No brake, no steering. Wait for the road to come back.
At that speed the tyre rides up on the water like a flat stone.
The puddles are always in the same place. Remember where, and miss them next lap.
Lift before the water, never in it.
It's the depth that matters. A few millimetres are enough at that speed.
The steering goes light first. That's your warning.
Go round it if you can. Two metres further beats swimming.
You don't drive over that. You ask for permission.
There's no tyre in the world that likes that.`],
/* quiet: water stands on the road */
puddles: [0, .2, `There's standing water in all the usual places, and in a few new ones.
Puddles along the edges of the road, and they're not getting any smaller.
The road has more lakes than Finland at the moment.
Watch the water collect in the dips. Every one of those is a trap.
Some of those puddles are deep enough to have a name.`],
puddlesAn: [1, .15, `Read the road. The shiny bits are deep, the dull bits are your friends.
The worst puddles are on the straights. You're faster there, so you float sooner.
I used to learn the puddles like corners. First gear, second gear, swim.
Water always runs to the low side of the road. So the high side's the better one.`],
/* ---------- spray ---------- */
spray: [0, .5, `There's nothing to see for {me}, only the spray of {R}.
All {dr} can see is a red light in a cloud.
Look at the spray coming off {R}! {me} is right in it!
Somewhere in that cloud is {R}. {dr} follows the red light.
{R} has vanished behind a curtain of water, and {me} chases the curtain.
The spray hangs in the air behind {R}, and {me} drives straight into it.
Nothing but white in front of {me}. That's the spray from {R}.
{R} throws up a wall of water, and {me} is in the worst of it.
How do you attack a car you can't see? {dr} is trying to find out.
The visor of {dr} must be streaming. {R} is soaking everything behind.
A rooster tail off the back of {R}, and {me} gets the lot.
Following {R} in this is an act of faith for {dr}.
{dr} sits {g} behind {R}, and probably can't read a thing on that car.
Two cars, one cloud. {R} makes it, {me} drives through it.`],
sprayAn: [1, .2, `You steer by the rear light of the car in front. And you hope that driver gets it right.
Move half a car to the side and suddenly you can see again.
The leader's the only one out there with a clear view.
You smell the brakes before you see them. True story.
In the spray you brake by counting, not by looking.
Stay out of the middle of it. The edges are clearer.
The closer you get, the less you see. It takes real trust.
That's why a good place on the grid is worth double in the wet.
Most of that water comes from under the car, not from the tyres. The floor's like a giant pump.`],
/* ---------- tyres ---------- */
tyres: [0, .25, `[W,race] Full wet tyres for the whole field. Deep grooves, and they need every millimetre.
[W,race] Everybody's on the full wets. They look like tractor tyres next to a slick.
[W,race] Full wets on the number seven car, and on everybody else's. No gambling today.
[W,pour] Full wets, and they've plenty of work to do. The water just keeps coming.
[W] The big grooved tyres are on. Every one of them is a pump.
[I,race] Intermediates all round. The tyre for a road that can't make up its mind.
[I,race] The whole field's on intermediates. Some grooves, some grip, some hope.
[I,race] Intermediate tyres for {me}, and for everybody else as well.
[I,solo] {me} is on the intermediates. Some grooves, some grip.
[W,solo] Full wet tyres on the number seven car. Big grooves, and they've work to do.
[S,dry,solo] A fresh set of slicks for {me}. They'll never be better than now.
[I,pour] Intermediates in this? There's more water than those tyres were made for.
[I,drizzle] Light rain, intermediate tyres. That looks like the right choice.
[I,wet] The intermediates are doing the job. Not much more, but they're doing it.
[S,wet] Slicks on a wet road! That's like racing on soap!
[S,wet] No grooves in those tyres, and water on the road. {dr} needs very gentle hands.
[S,wet,race] They're all on slicks, and it's wet. Somebody's going to regret that.
[S,dry] Slick tyres, dry road, no excuses.
[S,dry,race] Everybody's on slicks today. As much rubber on the road as you can get.`],
tyresAn: [1, .15, `[W] The full wet gives you safety, not speed. In this, I'll take safety.
[W] At full speed, one of those tyres throws aside more than eighty litres of water a second. That's a bathtub every two seconds.
[W] The grooves let the water out, but the blocks move about. The car feels like it's on tiptoe.
[W] They're a centimetre taller than the dry tyres. It lifts the car out of the water a little.
[W,stopped] Those full wets were right at the start. On a drying road they just get hot.
[I] An intermediate's a compromise. Never perfect, never useless.
[I] The grooves are shallower than on a full wet. Great in the damp, lost in a river.
[I] Thirty litres of water a second, that's what one of those can shift. A full wet does nearly three times that.
[I,stopped] They'll start to overheat on a dry line. Look for the damp bits and cool them down.
[I] Keep some heat in them. A cold intermediate is just a round piece of wood.
[S,wet] A slick has nothing to push the water away with. It just swims.
[S,wet] On slicks in the wet you drive with your fingertips, and with your eyes half closed.
[S,dry] A slick works like chewing gum. Get it warm and it sticks to everything.
[S,dry] No tread, no drama. Four palms of rubber, that's all that holds the car.`],
/* ---------- braking in the wet ---------- */
brakeWet: [0, .2, `[race] The braking points have moved. Everybody's on the brakes earlier in this.
{c} next, and in the wet you start thinking about it much sooner.
Fifty metres earlier on the brakes. That's the rule of the day at {t}.
[race] The brake boards mean nothing today. They all brake by feel.
Nobody brakes late in this and gets away with it for long.
Watch where they brake for {c}. That's miles earlier than in the dry.
Long, soft braking zones today. Nothing sudden.
Every braking zone's a question today, and the road won't tell you the answer in advance.
[race] {me} has to brake earlier than usual, like everybody else out there.
On a day like this, braking early is the quick way round.
Down the straight, and off the throttle long before the usual place.`],
brakeWetAn: [1, .15, `Brake earlier, brake softer, then wait. A wet corner starts much sooner.
Squeeze the pedal. Stamp on it and the front wheels lock.
Get all the braking done in a straight line. In the wet a tyre can't do two jobs.
[!line] Brake on the rough tarmac beside the usual line. There's more grip there.
The distance grows a lot faster than you think. Half as much again, easily.
In the rain you win time on the exit, not on the brakes.
Lock a wheel in this and it just keeps sliding. Let go, count to one, try again.
You press less, so you need more road. It's as simple as that.
Pick a new marker for every corner. The one from yesterday puts you in the wall.`],
/* wet driving in general, quiet */
wetTalkAn: [1, .15, `[!line] The normal line's full of rubber, and wet rubber's like soap. Try a metre wider.
Everything's slower in the wet, except your heartbeat.
Short shift, smooth throttle, straight wheels. That's how you get power down in this.
Nobody enjoys this. But the ones who say they do are usually quick.
Stay off the white lines. They're paint, and wet paint has no friends.
In the rain, a second a lap is sitting there for anybody who finds the grip.
Your hands have to be slower than usual, and your brain quicker.
The rain makes every car the same. Almost. The rest is the driver.
You want the car straight as early as possible. Square it off, then go.`],
/* ---------- night ---------- */
night: [0, .25, `Floodlights all the way round {t}. It's bright as day down there.
Beyond the lights, nothing but black. On the track, broad daylight.
Racing under the floodlights at {t}. There's nothing quite like it.
Night has fallen over {t}, and nobody here is thinking of sleep.
The whole place is lit up like a stage, and {me} is on it.
[race] The cars glitter under the lamps. What a picture.
Under these lights, every mistake's on show.
The rest of the world's in bed. {t} is wide awake.
From lamp to lamp to lamp, that's how {me} flies through the night.
It's late, it's loud, and it's wonderful. Night racing at {t}.
There's something about racing in the dark. Everything sounds a little faster.
A ribbon of light in the darkness. That's {t} tonight.`],
nightAn: [1, .15, `At night you lose the horizon. You drive from lamp to lamp.
The track cools down after sunset, and the tyres notice.
They set the floodlights so they don't dazzle you. Mostly.
It feels faster at night. The world shrinks to the piece of road in front of you.
Your eyes need a lap or two. After that it feels normal.
People ask me where the headlights are. There aren't any. The floodlights do all the work.
I loved the night races. Cool air, no sun in your eyes, and dinner at midnight.
You brake where the light tells you to. Shadows are treacherous.
The body thinks it's bedtime. The right foot has to disagree.`],
nightWet: [0, .3, `Rain and floodlights. Every lamp has a twin on the tarmac.
The wet road's a mirror tonight. Beautiful to watch, horrible to drive.
Dark sky, bright lamps, white spray. {t} looks unreal.
[rain] The rain glitters in the floodlights like falling glass.
Wet and dark. If you wanted it easy, you came on the wrong night.
Long streaks of light on the road tonight, and {me} drives right through them.
Night-time, rain time, no time for mistakes.
You couldn't paint this. A soaked circuit, all lights and reflections.
Every puddle has its own floodlight in it. {t} is upside down tonight.
[rain] Under the lamps you can see every single drop. There are a lot of them.
{me} against the night and against the rain. That's a full programme.`],
nightWetAn: [1, .15, `The shine hides the puddles. You can't tell deep water from a reflection.
Look for the dull patches. Under the lamps, shiny means slippery.
Every drop on the visor turns a lamp into a star. You look through it, not at it.
Dark's fine. Wet's fine. Both together, and you earn your money.
The spray lights up in front of the lamps. It's like driving in a snow globe.
You use the reflections in the end. Where the lamps bend, the road bends.
This is what you dream about afterwards. Not always nicely.`],
/* ---------- contact with another car ---------- */
rub: [0, .55, `{me} and {R} touch{at}, just a kiss.
They brush against each other, {me} and {R}, and both keep going.
[side] Wheel to wheel, and a little more than that! {me} and {R} touch!
A light touch{at} between {me} and {R}. That's racing.
[side] {dr} leans on {R}, and {R} leans right back.
[side] Side by side, and they rub! {R} on the {side}, and nobody gives way!
Just a tap. {R} and {me} carry on as if nothing happened.
[side] A polite hello from {R} on the {side}, wheel against wheel.
You could hear that one! {me} and {R} rub{at}.
No more than a scuff between {me} and {R}.
{me} and {R} swap a bit of paint{at}.
[side] Elbows out! {me} and {R}, side against side{at}!
[front] {me} gives {R} a little nudge from behind!
[front] A tap on the rear of {R}, with compliments from {me}.
[back] {R} taps {me} from behind. Only a nudge.
[back] A little push from {R}, right on the tail of {me}.`],
rubAn: [1, .2, `That's fine. Nobody lost anything but a bit of paint.
A touch like that you feel in your elbow, not in the lap time.
Racing room is about a hand's width. They used most of it.
I'd call that a conversation, not a collision.
You leave a tyre mark on each other, and you laugh about it later.
If you never touch anybody, you aren't really trying.
Hard, but fair. I like that.
The wheels are the wide part of the car. Everybody forgets that once.`],
knock: [0, .8, `[side] That's a proper knock! {me} and {R} bang wheels{at}!
Contact{at}! {R} and {me}, and you could feel that one from here!
[front] {me} runs into the back of {R}!
[front] {R} gets a shove from behind! That was {me}!
[front] {me} doesn't stop in time, and hits {R} from behind{at}!
[back] {me} gets hit from behind by {R}!
[back] {R} runs into the back of {me}{at}!
[back] A thump from behind! {R} has hit {me}!
Bang! {me} and {R} collide{at}!
A real thump between {me} and {R}{at}!
No room for two{at}! {me} and {R} hit each other!
{R} and {me} come together{at}, and it isn't gentle!
[side] {R} on the {side}, and they clash! {me} holds on!
Oh, that's contact! {me} and {R}, hard enough to hurt!
They've hit each other! {me} and {R}{at}!
[wet] Nobody can stop on this road! {me} and {R} bang together{at}!
[wet] They slide into each other{at}! {me} and {R}!`],
knockAn: [1, .2, `[whole] Check the front wing after that. It's always the first thing to go.
One of them had to back out of that. Neither did.
That costs both of them speed, and helps everybody behind.
A knock like that can bend something you can't see.
Half a metre of patience was missing there, nothing else.
That's what happens when two cars want the same piece of road.
A little too optimistic from somebody there.
Contact always costs you speed. Better to give half a metre.`],
crashCar: [0, .95, `A big collision! {me} and {R}{at}!
Oh, that's a huge hit between {me} and {R}!
{me} and {R} crash into each other{at}!
They've collided, and hard! {me} and {R}!
[broken] Carbon everywhere! {me} and {R} have crashed{at}!
{R} and {me}, and a massive impact{at}!
[front] {me} goes straight into the back of {R}!
[front] {me} ploughs into {R}{at}! That's a heavy one!
[back] {R} slams into the back of {me}!
[back] {me} is hit hard from behind{at}! That was {R}!
[side] {R} and {me} smash into each other, side against side!
That's a crash! {me} and {R}, and that will have consequences!
Disaster{at}! {me} and {R} have run into each other!
[wet] No grip, no chance! {me} and {R} crash into each other{at}!`],
crashAn: [1, .3, `That's not a touch, that's a crash. First you breathe, then you count the wheels.
At that speed even a small mistake weighs a ton.
Ouch. You feel a hit like that in every bone.
It all happens so fast. One car's width decides everything.
The first thing to check now is the steering. Then the tyres.
You hear the bang, then it goes very quiet in your head.
The car takes most of it. That's what it's built for.
Nobody means to do that. But somebody always does.`],
/* ---------- contact with a wall ---------- */
graze: [0, .6, `{me} brushes the wall{at}!
A kiss with the barrier for {me}!
{me} scrapes along the wall on the {side}!
Sparks! {me} touches the barrier!
That was too close! {me} rubs the wall{at}.
A little contact with the barrier there for {me}.
The wall on the {side} has left its autograph on that car!
{me} uses all of the road, and a centimetre of wall!
Just a brush with the barrier, and on goes {me}.
There's paint on the wall{at} now, and it came from {me}!
{me} gets a little too friendly with the wall on the {side}!`],
grazeAn: [1, .15, `Close enough to polish the wheel nuts.
You look at the wall, you hit the wall. Look where you want to go.
A centimetre more and we'd be talking about a crash.
That's the sort of thing you don't mention at dinner.
The fast line's right next to the wall. Next to it, not in it.
You hear the scrape before you feel it. It isn't a nice sound.`],
wall: [0, .85, `Contact with the wall{at}! That was more than a brush!
{me} hits the barrier on the {side}!
Into the wall{at}, but {me} is still rolling!
A solid knock against the barrier for {me}!
{me} clouts the wall{at}!
Thump! That's the wall on the {side}, and {me} knows all about it!
{me} slides into the barrier{at}! That'll cost time!
Oh, {me} bounces off the wall on the {side}!
The wall says no! {me} hits it{at} and carries on!
[soft] {me} is into the tyre wall{at}! Lucky that it's soft!
{me} runs out of road and into the barrier{at}!`],
wallAn: [1, .15, `The car's still going. A lucky escape.
The hands go where the eyes go. Never look at the wall.
That one hurts on the stopwatch more than in the car.
The wall never moves. I've checked.
[race] Shake it off. There's still a race to run.
[solo] That lap's ruined, but the next one's a clean sheet.
Brake a touch earlier, and it never happens.
Feel the car on the next straight. If it pulls to one side, something's bent.`],
crashWall: [0, .95, `Into the barrier goes {me}{at}! That's a hard hit!
{me} is in the wall{at}!
Bang! Straight into the wall on the {side}!
{me} slams into the barrier{at}!
Oh, a big hit{at}! {me} has found the barrier!
Big impact for {me}! The wall on the {side} wins that argument!
{me} hits the wall hard! I hope the car's in one piece!
Crash! {me} goes into the barrier{at}!
[soft] The tyre wall catches {me}, and it had a lot to catch!
[wet] {me} slides off the wet road and hits the barrier hard{at}!
That's a heavy knock{at}! The wall doesn't move for anybody!`],
crashBig: [0, 1, `A huge impact{at}! {me} has gone in very hard!
Oh no! An enormous hit for {me}{at}!
That's a massive accident{at}! I hope our driver's all right!
{me} smashes into the wall on the {side}! That's a very big one!
What an impact! {me} hits the barrier at tremendous speed!
Oh, that's horrible! {me} is in the barrier on the {side}!`],
/* ---------- broken parts ---------- */
wing: [0, .85, `[half] The front wing's damaged on the {side}!
[half] {me} has hurt the {side} side of the front wing!
[half] Something's broken on the front wing, on the {side}!
[half] Part of the front wing has gone, on the {side} hand side.
[half] There's damage at the nose of the number seven. Front wing, {side} side.
[half] The {side} end of that front wing has seen better days!
[gone] The {side} side of the front wing is gone!
[gone] {me} has lost the {side} half of the front wing!
[gone] There goes the front wing, on the {side}!
[gone] The {side} end of the front wing has been torn right off!
[gone] Half a front wing, that's all {me} has left! The {side} side's gone!
[both] The whole front wing's gone! Both sides!
[both] {me} has no front wing left!
[both] Nothing left of that front wing on the number seven!
[both] Both sides of the front wing have been ripped off!`],
wingAn: [1, .2, `[full] Less grip at the front now. The car will push wide in the fast corners.
[full] Turn in earlier, and be patient. The nose won't bite like it did.
[full] That's a lot of downforce left behind on the road.
[full] Slow corners will be all right. It's the quick ones that hurt now.
[!full] Looks worse than it is. The car still does what it's told.
[!full] It isn't pretty any more, but it's still quick.
[!full] Cosmetic, I'd say. The stopwatch will tell us.
A front wing's made to be light, not to be leaned on.
It's the first thing there and the first thing to break.
That's an expensive piece of carbon lying on the road.`],
rearWing: [0, .85, `[half] The rear wing has taken a knock!
[half] {me} has damage at the back! The rear wing's been hit!
[half] That's hurt the rear wing of the number seven!
[half,car] Rear wing damage for {me}! Somebody's left a mark on it.
[half] The rear wing isn't what it was! {me} is carrying damage.
[gone] The rear wing's gone! {me} has lost it completely!
[gone] No rear wing on the number seven! It's been torn right off!
[gone] There goes the rear wing! {me} has nothing left at the back!
[gone] {me} has lost the rear wing! What a mess!
[gone] The whole rear wing has been ripped off the car!`],
rearAn: [1, .2, `[full] The back of the car's going to dance now. Gentle hands.
[full,gone] Quick on the straights, horrible in the corners. That's life without a rear wing.
[full] Careful on the brakes. The tail wants to come round.
[full] You can't lean on the rear any more. Every fast corner's an adventure.
[!full] The car doesn't seem to mind too much. The stylists will.
[!full] It's bodywork. It still goes where it's pointed.
The rear wing is what holds the back down. You notice it when it's hurt.
[car] That was a hit from behind. You never see those coming.
Ugly. A racing car should have both its ends.`],
wheel: [0, 1, `A wheel's off! The {wh} is gone!
{me} has lost the {wh} wheel!
Three wheels on the number seven! The {wh} has been torn off!
That has ripped the {wh} wheel clean off!
The {wh} wheel has gone its own way! {me} is on three!
Oh, look at that! No {wh} wheel on the car any more!
The {wh} wheel's gone! {me} isn't going far like that!
There's a wheel missing on the number seven! It's the {wh}!
The hit has taken the {wh} wheel off!
One, two, three. The {wh} wheel has left the car!`],
wheelAn: [1, .2, `You can drive with a broken wing. You can't drive on three wheels.
The suspension folds up so the driver doesn't have to.
When a wheel goes, the race goes with it.
That's what a big hit does. The corner of the car is made to give way.
I've been there. You turn the wheel and nothing answers.
Three wheels are fine for a pram. Not for this.`],
/* ---------- the end for our driver ---------- */
outMe: [0, .6, `And that's the end of the race for {me}.
{me} is out! The car can go no further.
It's over for {me}. A sad way to end the day at {t}.
{me} is out of the race. That's retirement.
No more racing today for {me}. The car's finished.
Race over for the number seven. That's as far as it goes.
That's it for {me}. Out of the race.
A cruel end to it. {me} is out.
{dr} won't see the flag today. The car's too badly hurt.
The number seven is out of the race at {t}.
All that work, and it ends like this. {me} retires.
The race goes on, but not for {me}.`],
outFree: [0, .5, `That's too much damage. {me} can't carry on like that.
The car's too badly damaged to drive on. It needs repairs.
{me} stops. That car goes nowhere without repairs.
That's as far as this car goes. Repairs are needed.
And that's the end of the run for {me}. The car's too badly hurt.`],
outMeAn: [1, .15, `That's how quickly a race can end.
A real shame. There was more to come today.
The race goes on without the number seven car.
A hard way to finish. The car's out, and that's that.
The main thing is that the driver's in one piece. Cars can be mended.
You sit there, you switch off, and it's so quiet. I never got used to it.
It hurts tonight. Tomorrow you can't wait to get back in.
The next grid is a fresh start. It always is.`],
/* ---------- the others get it wrong ---------- */
rivOut: [0, .7, `{R} is out of the race!
That's the end of the day for {R}.
{R} retires! One car fewer in this race.
{R} is out{at}! That car's going nowhere.
No way back for {R}. The race is over.
{R} is done for the day.
We've lost {R}! Out of the race{at}!
[wall] {R} is in the wall{at}, and out of the race!
[wall] Into the barrier goes {R}{at}! That's retirement!
[wall] {R} has crashed out{at}!
[wall] A heavy one for {R}, into the wall{at}! That car won't go any further!
[car] {R} and {B} collide{at}, and {R} is out!
[car] Contact with {B}, and {R} is out of the race!
[more] And now {R} is out as well!
[more] Another one gone! {R} joins the list of retirements.
[more] The field's getting smaller. {R} is out too.
[wet] The conditions have claimed {R}! Out of the race{at}!
[wet,wall] {R} slides into the wall{at}, and that's the end of it!`],
rivOutTwo: [0, .85, `{R} and {B} are both out!
A double retirement! {R} and {B} are gone!
Two cars out in one go! {R} and {B}!
{R} and {B} take each other out{at}!
That's {R} out, and {B} as well! Two cars gone{at}!
Both of them! {R} and {B} are out of the race!`],
rivOutMany: [0, .95, `A pile-up{at}! {n} cars are out!
Cars everywhere{at}! We've lost {n} of them!
Carnage{at}! {n} cars out in a single accident!
What a mess{at}! {n} cars won't be going any further!
A chain reaction{at}! {n} cars are out of the race!`],
rivOutAn: [1, .2, `To finish first, first you have to finish. Oldest rule there is.
I feel for them. A whole week of work, gone in a second.
Watch out for the bits on the road.
One less to beat. Nobody says it out loud, but everybody thinks it.
That can happen to anyone out there. It usually happens when you think you've got it under control.
Take care coming through there. The road may be dirty.
[wet] That's the rain for you. It sends the bill straight away.`],
rivWall: [0, .7, `{R} is in the wall{at}!
Trouble for {R}! Into the barrier{at}!
{R} has hit the barrier{at}! That looked expensive.
Oh, {R} has gone off and found the wall{at}!
{R} has lost it{at} and hits the barrier!
{R} smacks the wall{at}, but keeps going!
[wet] The wet road catches out {R}{at}! Into the wall!`],
rivCar: [0, .7, `{R} and {B} have come together{at}!
Contact between {R} and {B}{at}!
{R} and {B} collide{at}! Neither will be happy with that.
They touch! {R} and {B}, one car against the other{at}!
{B} and {R} trip over each other{at}!
Wheel banging{at}! {R} and {B} are fighting over the same piece of road!
{R} and {B} hit each other{at}! That was no kiss!
[wet] Nobody can see a thing in there, and {R} and {B} touch{at}!
[wet] {R} slides into {B}{at}!`],
rivWing: [0, .5, `{R} has lost part of the front wing!
Damage for {R}! There's a piece missing at the front.
The front wing's broken on that {R} car.
{R} is carrying damage. The front wing isn't complete any more.
Bits flying off {R}! That's front wing.`],
mistake: [0, .5, `{R} brakes too late{at}!
{R} has got that wrong{at}! Too late on the brakes!
{R} goes in too deep{at}!
A mistake from {R}{at}!
{R} misses the braking point{at}!
Too much speed, not enough corner! {R} overcooks it{at}!
{R} arrives{at} far too fast!
That's untidy from {R}{at}.
{R} gets greedy on the brakes{at}!
Oh, {R} has asked too much of the brakes{at}!
That's not how {R} wanted to take that corner!
A slip from {R}{at}. That costs time.
[close] {R} makes a mistake{at}! Is that the chance for {me}?
[close] The door opens a little! {R} is in too deep{at}, and {me} is right there!
[wet] {R} runs out of grip on the brakes{at}!
[wet] The wet road catches out {R}{at}!
[wet] {R} brakes, and nothing happens{at}!`],
mistakeAn: [1, .2, `You brake two metres too late, and you pay for it all the way to the next corner.
Even the good ones do that. The question is how often.
[close] That's what you wait for. Now be there on the exit.
The brakes don't forgive optimism.
Tired eyes, late feet. It happens to everybody.
That's a mistake you only notice when it's already too late to fix it.
[wet] In this, the braking point moves every lap. Somebody was half a second behind the news.`],
/* ---------- open rear wing ---------- */
drs: [0, .6, `The rear wing opens! {me} gets a push down the straight!
Flap open for {me}! Less drag, more speed!
There goes the wing, and there goes {me}!
{me} has the wing open, and the speed keeps climbing!
The rear wing opens up, and {me} flies!
Less drag for {me} now. Here comes the extra speed!
[solo] Open wing, open road! {me} stretches out!
[race] {me} is close enough, and the wing opens! {R} had better look back!
[race] The flap's open! {me} is hunting {R}!
[race] That's the open wing for {me}! Watch the gap to {R} shrink!
A gap opens up in that rear wing, and the car leaps ahead!
[race] Within a second, wing open, foot down! {me} goes after {R}!
{dr} opens the wing. You can almost hear the car breathe out!
[race] The rear wing's open, and {R} suddenly looks very slow!`],
drsAn: [1, .2, `Open the flap and the air just goes through. That's worth ten kilometres an hour and more.
It shuts the moment you touch the brakes. Then all the grip comes back.
[race] You only get it within a second of the car ahead. That one was earned.
No sharp steering while it's open. There's less holding you down.
[race] It gets you alongside. The rest you still have to do yourself.
[race] That's why the last corner before a straight matters so much. Be within a second, or go home.
It's like taking your hand off the back of the car. Off it goes.
[solo] In a race you'd have to earn that. Alone, you get it every lap.`],
/* ---------- qualifying: one car against the clock ---------- */
qIntro: [0, .4, `Qualifying at {t}. One car, one lap, one clock.
[dry] Qualifying trim at {t}. No rivals today, just {me} against the stopwatch.
{me} is out for a flying lap of {t}.
This is qualifying at {t}. Everything for one perfect lap.
An empty circuit and a running clock. {me} goes for it at {t}.
No traffic, no excuses. {me} builds up for a lap of {t}.
It's all or nothing at {t}. {me} is coming round to start the lap.
Here comes {me}, building up speed for a lap of {t}.
[rain] Qualifying in the rain at {t}, and {me} is out there alone.
[rain] A wet qualifying lap at {t}. Nobody there but {me} and the puddles.
[night] Qualifying under the floodlights at {t}, and {me} has the stage.`],
qStart: [0, .6, `Across the line, and the lap begins now!
The clock's running! {me} is on a flying lap!
And here we go! {me} starts the lap!
That's the line. From here on, every hundredth counts.
{me} is on the lap! Not a word to the driver now!
Now it's for real. The stopwatch is ticking.
Over the line at full speed, and {me} is on the clock!
The lap's on! Deep breath, {t}!`],
qAim: [0, .3, `The time to beat is {aim}. That was the real pole here in {year}.
{aim}, that's what pole position took here in {year}. Let's see how close {me} gets.
The real thing was {aim}, back in {year}. No pressure, then.
In {year} it took {aim} to be on pole at {t}.
The number on the wall says {aim}. That's the real pole time of {year}.
Everyone here knows the number. {aim}, the pole of {year}.
{me} is chasing {aim}, the real pole time of {year}.`],
/* wet road: the real time was driven in the dry */
qAimWet: [0, .3, `On a dry road the mark is {aim}, the real pole of {year}. Not today, not in this.
{aim} was pole here in {year}, but nobody's getting near that on a wet road.
The real pole of {year} was {aim}. In the wet that belongs to another world.`],
qAimAn: [1, .15, `Nobody finds that in one lap. You take it apart, corner by corner.
A time like that has no weak corner. That's the hard part.
Forget the number while you drive. It comes by itself, or it doesn't come at all.
You don't beat a time like that. You sneak up on it.
Everything has to fit for that. Braking, line, exit. In every single corner.
It looks close on paper. Every tenth of it is a mountain.`],
/* first lap: nothing to compare with yet */
qSec: [0, .4, `{time} for the {sec} sector.
The {sec} sector's done, in {time}.
The clock stops at {time} for the {sec} sector.
A first marker in the {sec} sector. {time}.
{me} is through the {sec} sector in {time}.
{sec} sector, {time}. That's something to build on.
{time} in the {sec} sector, and {me} presses on.
There's the {sec} sector time, {time}.
That's the {sec} sector on the board. {time}.
{time}. The {sec} sector's in the bag.`],
qSecAn: [1, .1, `Good. No mistakes, that's what the first one's for.
A solid start. Now keep the same rhythm.
You can hear there's a bit more in it.
Don't look at the number. The next corner doesn't know it.
Each sector's like a little race. Win one, start the next.
That's a base. The speed comes on top.
Neat and tidy. Now a bit braver.`],
qUp: [0, .6, `Quicker in the {sec} sector, by {d}!
{d} found in the {sec} sector!
{me} gains {d} in the {sec} sector!
The {sec} sector is {d} better than on the best lap!
Oh, that's good! {d} up in the {sec} sector!
{sec} sector, {time}. That's {d} faster than before!
{me} is flying! {d} quicker in the {sec} sector!
The {sec} sector shrinks by {d}! This is the one!
{d} to the good in the {sec} sector!
There's the improvement! {d} in the {sec} sector!
{dr} has found something in the {sec} sector. {d}, to be exact!
Look at that {sec} sector! {time}, better by {d}!
Up by {d} in the {sec} sector. Keep going, keep going!`],
qUpAn: [1, .25, `Now don't get excited. The lap isn't finished.
That comes from the exits. You could hear the throttle go down earlier.
Lovely. Same again in the next one, please.
That's confidence. The car didn't change, the driver did.
The hard part is not to throw it away now.
When it flows like that you want the lap to go on for ever.
That's the difference between driving a corner and attacking it.
More of the same, and nothing silly.`],
qDown: [0, .35, `{d} lost in the {sec} sector.
Not quite there. {d} down in the {sec} sector.
{me} drops {d} in the {sec} sector.
The {sec} sector was better on the best lap. {d} slower this time.
{time} in the {sec} sector. That's {d} too much.
{d} gone in the {sec} sector. {me} has to find it somewhere else.
The {sec} sector doesn't want to play. {d} down.
Slower in the {sec} sector, by {d}.
Hm. {d} missing in the {sec} sector.
{me} leaves {d} behind in the {sec} sector.
The clock shakes its head. {d} down in the {sec} sector.
That {sec} sector wasn't the best one. {d} slower.`],
qDownAn: [1, .15, `Finish the lap anyway. You learn more from the bad ones.
Braked too early, or turned too much. One of the two.
A tenth here, a tenth there. It adds up before you know it.
Don't try to win it back in one corner. That makes it worse.
That usually starts one corner before you notice it.
You can lose it in one corner, but you never find it in one.
Shake the hands loose on the straight, and go again.`],
qSame: [0, .3, `The {sec} sector's the same as before, almost to the hundredth.
Nothing in it. The {sec} sector is a copy of the best one.
{time} in the {sec} sector again. Consistent, at least.
Dead level with the best lap in the {sec} sector.`],
/* the lap is over and it counts */
qLap: [0, .5, `{time} for {me}.
There's the line. {time}!
{me} stops the clock at {time}.
The lap's done. {time} on the board.
Across the line, and it's {time}.
{time}. That's the lap time for {me}.`],
qBest: [0, .7, `{time}! The best lap of the session for {me}, by {d}!
Improvement! {time} for {me}, {d} better!
{me} does it! {time}, and that's {d} quicker!
There it is! {time}, a new best by {d}!
The best one yet! {time}, and {d} came off the time!
{d} faster! {me} stops the clock at {time}!
{time}! {me} keeps finding time. {d} again!`],
qNoBest: [0, .3, `{time}. No improvement for {me}, {d} slower than the best.
{time} this time. The best lap still stands, by {d}.
Not this one. {time}, and that's {d} off the best.
{me} can't improve. {time}, {d} short.
Close, but the best lap stays where it is. {time}.
{time} for {me}. The earlier lap was better by {d}.`],
/* compared with the real pole time, said right after the lap time */
qPole: [0, 1, `That's faster than the real pole of {year}! By {D}!
{me} has beaten the real pole time of {year}! {D} quicker!
I don't believe it! {D} under the real pole time of {year}!
The real pole of {year} is beaten, by {D}! What a lap!
That would have been pole position in {year}! {D} to spare!
Somebody call the record keepers! {D} faster than the pole of {year}!
Pole position in {year} took {aim}! {me} is {D} quicker!
Better than the real thing! {D} inside the pole time of {year}!`],
qNear: [0, .8, `That's only {D} off the real pole time of {year}!
{D}! That's all that's missing to the real pole of {year}!
Within {D} of the real pole time! Incredible stuff!
The real pole of {year} is {D} away! {me} can almost touch it!
{D} off the pole time of {year}! That would have been the front of the grid!
So close! {D} short of what pole position took in {year}!
You could cover it with a blink. {D} to the real pole of {year}!`],
qClose: [0, .5, `That's {D} off the real pole time of {year}.
{D} to find, and {me} would be level with the real pole of {year}.
The real pole of {year} was {D} quicker. That's a serious lap.
{D} away from what it took to be on pole in {year}.
Compared with the real pole of {year}, {me} is {D} short.
{me} is {D} behind the real pole of {year}, and getting warm.
The gap to the real pole time of {year} is {D}.`],
qFar: [0, .3, `The real pole time of {year} is {D} away.
That's {D} off the real pole of {year}. There's work to do.
{D} slower than the real pole of {year}. It's a start.
Pole here in {year} was {D} faster. Now you know how good those people are.
{me} is {D} off the pace of the real pole in {year}.
To be on pole in {year}, {me} would have to find another {D}.
The real pole of {year} is still a long way off. {D}.`],
qLapAn: [1, .2, `You always think there was more in it. And there always is.
Good lap. The next one will be better, because now they know where.
The last corner decides if you smile or not.
That's how you do it. Build it up, lap by lap.
Every time you cross the line you want to turn round and do it again.
There's no traffic, no wind to blame. That's the honest time.
A second is made of ten tenths, and every tenth lives in a different corner.
Now breathe out. Then go again.
I'd watch that lap back tonight. There's always one corner that surprises you.`],
qPoleAn: [1, .5, `I've got goosebumps. That's a proper lap.
Frame it. Hang it on the wall.
You do a lap like that once, and you remember it for ever.
Every corner was right. Every single one.
Nobody's going to believe that in the paddock.
I used to get paid for this, and I never did one of those.`],
/* our driver uses too much road */
qLimits: [0, .6, `All four wheels over the line{at}! That lap won't count!
Track limits{at}! {me} loses this lap!
That's too wide{at}! The lap is gone!
{me} runs out of road{at}, and out of the lap!
Over the white line with all four wheels! The time won't stand!
Oh no, that's outside the track{at}! This lap is deleted!
{me} has used more circuit than there is{at}! No time for this lap!
Too much of a good thing{at}! That lap doesn't count any more!
The white line's the limit, and {me} went past it{at}. Lap deleted.
That's a shame. All four wheels off{at}, and the lap is worth nothing now.
Track limits! It only takes one corner, and {me} has found it!
Wide{at}, with everything over the line. {me} will have to do that again.`],
qLimitsAn: [1, .2, `One wheel has to stay on the paint. That's the whole rule.
Finish the lap anyway. Use it to practise the rest.
You carry a bit too much speed in, and the road just runs out.
It feels fast, because it is fast. It just isn't allowed.
The stewards have a camera on every corner, and no sense of humour.
Better to lose half a tenth in the corner than the whole lap.
That's what happens when you find the limit. You have to go one step over it.
Bring the next one back by half a metre. Same speed, less road.`],
qInvalid: [0, .4, `{time}, but it doesn't count. The track limits, remember.
The clock says {time}. The stewards say no.
{time} for nothing. That lap was already deleted.
{me} crosses the line, but there's no time for this one.
A pretty lap with an ugly footnote. It doesn't count.
Forget that one. Too wide, no time. On to the next.`],
/* between the sectors, quiet */
qTalk: [0, .15, `{me} is alone out there. Just the engine, the wind and the clock.
No rivals, no slipstream, no excuses. Only {me} and {t}.
A lap takes about as long as it takes to boil an egg badly.
You could hear a pin drop up here. All eyes on the clock.
{dr} uses every bit of the road.
Lap {lap} for {me}, and the search for time goes on.
It's all about hundredths now.
{best} is the best so far. Is there more in it?
The best lap of the session stands at {best}.
{dr} is looking for a perfect lap at {t}. Nobody has ever found one.`],
qTalkAn: [1, .1, `In qualifying you brake ten metres later, and you hope.
You build a lap from the last corner of the lap before.
A perfect lap doesn't exist. That's why you keep looking for it.
The car's light, there's hardly any fuel in it. You feel that in every change of direction.
One lap, and everything has to fit. That's why it's the hardest thing we do.
Don't chase the last tenth in every corner. Pick three corners, and take it there.
The best qualifying laps look boring from the outside. No slides, no drama.
You hold your breath without noticing. Then you cross the line and you're dizzy.
If one corner goes wrong, forget it before the next one starts.
It's never the brave corner that costs you. It's the slow one you didn't respect.
Use all the road on the way out. It's been paid for.
In your head you've driven this lap a hundred times. Now you just have to repeat it.`],
};
/* question and answer for quiet moments. The conditions work as above */
export const ASK = [
['[race] How hard is it to follow another car closely?', `You lose sight of the braking markers. You drive by memory.`],
['[race] What makes a good overtaker?', `Surprise. If your rival can see it coming, it isn't a move.`],
['[race] Would you rather lead or chase?', `Chase, every time. You've a target, and you've got the slipstream.`],
['[race] Is it better to defend, or simply to drive faster?', `Faster. But if you can't be faster, be in the way.`],
['How much of racing is courage?', `Less than you think. Most of it is judgement, and then a pinch of courage.`],
['What do you look at from inside the car?', `Never the bonnet. You look at the place where you want to be in three seconds.`],
['What is the most common mistake out there?', `Turning in too early. It feels fast, and then you run out of road.`],
['How do you find those last few tenths?', `On the brakes. Not later, but softer. Let the car roll into the corner.`],
['When do you use the boost?', `Out of a slow corner, onto a long straight. Anything else is a waste.`],
['Does the driver ever get to rest during a lap?', `On the straight, for a breath or two. Then it all starts again.`],
['Why do they use the whole road?', `Because a wider arc is a faster arc. The width's free, so take it.`],
['What does a perfect lap feel like?', `Slow, strangely enough. You've time for everything.`],
['[race] What goes through your head on the grid?', `Nothing at all, if you're any good. Shopping lists, if you aren't.`],
['How heavy is the brake pedal in one of these?', `Think of a leg press at the gym. Then do it ten times a lap.`],
['Do they talk much in the car?', `The good ones hardly. When it's quiet on the radio, it's going well.`],
['[race] Can you hear the other cars around you?', `You feel them more than you hear them. The back of your neck knows.`],
['[race] What do you say to a driver who loses a place?', `Nothing. They know. Give them two corners and they'll be cross in a useful way.`],
['Is it the car or the driver?', `The car gives you the limit. The driver decides how close to it you live.`],
['[wet] How do you learn to drive in the rain?', `Slowly, and then by accident.`],
['[wet] What can you actually see out there?', `A bit of kerb, a red light, and a lot of hope.`],
['[wet] Did you like racing in the rain?', `I liked having raced in the rain. Afterwards. In the shower.`],
['[wet] Where do you find grip on a day like this?', `Everywhere you'd never drive in the dry. Wide in, wide out, off the rubber.`],
['[night] Is it strange to race at night?', `Only for the first lap. Then you forget there's anything beyond the lamps.`],
['[night] How do you stay awake for a race this late?', `Trust me, at three hundred kilometres an hour that isn't a problem.`],
['[quali] Is one lap harder than a whole race?', `Much harder. In a race you can put a mistake right. Here it's in the books.`],
['[quali] How much more risk do you take in qualifying?', `Every bit you left in the bag on Friday.`],
['[quali] What is the worst place to lose time?', `The last corner. You've done everything right, and you throw it away in sight of the line.`],
];
