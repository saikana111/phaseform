export const sources = {
 genre: ['SINEE', 'Schranz in 27 tracks', 'https://sinee.de/en/magazine/schranz-die-geschichte-des-hardtechno-von-chris-liebing-bis-klangkuenstler', 'Use Viper XXL’s Positive Distortion and O.B.I.’s Gehoersturz I as listening references. Count how long a kick pattern persists and mark where the top loop changes.'],
 live: ['Dirty Epic', 'Chris Liebing on live mixing', 'https://dirty-epic.com/2024/09/03/dirty-epic-interview-with-chris-liebing/', 'Liebing describes keeping a loop running during a handover with Speedy J. Rehearse the same musical idea with one repeating bar under a developing second deck.'],
 phrase: ['Native Instruments', 'Phrase mixing, by Sara Simms', 'https://www.native-instruments.com/blogs/blog/phrase-mixing', 'Count bars from a verified section change. Listen for a fill, a disappearing hat, or a returning kick to confirm where the next phrase begins. Phrase lengths vary.'],
 bass: ['Digital DJ Tips', 'Why mixes sound muddy', 'https://www.digitaldjtips.com/why-your-dj-mixes-sound-muddy/', 'Let one deck supply the low end during the overlap. Introduce the second rhythm with LOW reduced, then trade bass roles at a phrase boundary.'],
 cut: ['Digital DJ Tips', 'Five basic DJ transitions', 'https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/', 'A cut depends on the musical placement in both records. A beatless passage also creates space for the other deck’s drums. Audition both sides of the edit.'],
 filter: ['Crossfader', 'Mixing with high-pass filter and EQ', 'https://wearecrossfader.co.uk/blog/how-pro-djs-mix-house-tech-how-its-done/', 'Introduce B with its bass reduced. Gradually high-pass A, then restore B’s bass to bring weight back into the mix.'],
 hardware: ['Serato Support', 'DDJ-FLX4 quickstart for DJ Lite', 'https://support.serato.com/hc/en-us/articles/10317764199951-Pioneer-DJ-DDJ-FLX4-Quickstart-Guide-Lite', 'Use channel CUE for headphone checks, channel faders for level and 4 BEAT / EXIT to toggle a one-bar loop in 4/4. Centre the crossfader and switch off Smart Fader and Smart CFX for these exercises.']
};
export const coaching = {
 cut: {listen:'Count four bars over A. Sing the first kick of B before it lands. A successful cut sounds like one drummer changed patterns.',repair:'If the switch feels like a stumble, solo B in Serato and confirm that the cue begins a phrase. A loud first kick can also be beat two.',refs:['cut','phrase','genre']},
 swap: {listen:'Follow the weight beneath the hats. You should hear B’s percussion before its kick takes over at bar nine.',repair:'If the kick blooms or vanishes at the exchange, rehearse just the two LOW knobs. Check gain match again with each deck solo.',refs:['bass','phrase','genre']},
 loop: {listen:'Count four kicks between loop seams. Keep that pulse stable while the percussion on B changes around it.',repair:'If the seam flams, check A’s beatgrid and choose a cleaner bar. Close A’s fader before releasing the loop.',refs:['live','hardware','bass']},
 filter: {listen:'Hear A’s heavy rumble thin out while its hats remain. B’s full kick should arrive as that space opens.',repair:'If the handoff sounds hollow, shorten the sweep or restore B’s LOW earlier. Return A’s CFX to centre after closing its fader.',refs:['filter','bass','hardware']},
 bridge: {listen:'Find a lighter passage on A. B’s drums should give that passage a pulse while A’s remaining texture stays audible.',repair:'If both kicks fight for the first four bars, audition a quieter section of A or switch to the bass swap lesson.',refs:['cut','phrase','genre']}
};
export const additionalRecipes=[
 {id:'filter',name:'High-pass handoff',level:'Intermediate',bars:8,description:'Peel the low end away from A with CFX, then give B the kick. Use a short sweep when long overlaps turn muddy.'},
 {id:'bridge',name:'Percussion bridge',level:'Foundation',bars:8,description:'Bring B’s drums underneath a lighter passage on A. Keep both EQs neutral and control the balance with the two channel faders.'}
];
export const additionalSteps={
 filter:[
 [0,'Introduce the top loop','B · PLAY + CHANNEL FADER','Start B with LOW fully down and ease its fader up through the first four bars.',['bplay','bfader']],
 [2,'Thin the outgoing kick','A · CFX','Turn the filter clockwise from centre toward a high pass. Listen for A’s rumble receding by bar five.',['afilter']],
 [4,'Restore the incoming bass','B · LOW','Return B’s LOW to noon on beat one, then lower A’s fader over three bars.',['blow','afader']],
 [7,'Reset the filter','A · CFX','With A closed, return its CFX to centre. B should carry the room alone.',['afilter','afader']]],
 bridge:[
 [0,'Start the drum bed','B · PLAY + CHANNEL FADER','Start B on the marked downbeat, with LOW at noon. Bring the drums up over four bars.',['bplay','bfader']],
 [2,'Listen through the break','A + B · CHANNEL FADERS','Keep A’s texture audible as B’s pulse grows. Listen for a doubled kick.',['afader','bfader']],
 [4,'Hand over the phrase','A · CHANNEL FADER','With B at matched level, ease A down over three bars.',['afader']],
 [7,'Clear the outgoing deck','A · CHANNEL FADER','Close A before its next kick-heavy section. B continues alone.',['afader']]]
};
export function sourceLinks(ids){return ids.map(id=>{const [publisher,title,url]=sources[id];return `<a href="${url}" rel="noreferrer" target="_blank">${publisher} · ${title} ↗</a>`}).join(' ')}
sources.midi=['AlphaTheta','DDJ-FLX4 MIDI message list','https://downloads.support.alphatheta.com/software_info/dj-controllers/DDJ-FLX4/DDJ-FLX4_MIDI_message_List_E1.pdf','The practice mixer reads channel fader and LOW EQ movements from decks 1 and 2, plus deck 1 CFX for the high-pass lesson. Connect from the practice window.'];
