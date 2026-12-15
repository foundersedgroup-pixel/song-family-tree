// Builds data/seed.json from the curated list below.
// Run: node scripts/build-seed.mjs
//
// Only well-documented, credited borrowings are included. Each entry was
// chosen because it is widely documented (liner-note credits, Wikipedia
// articles). If a relationship could not be confirmed with confidence it was
// left out. Never add a relationship you cannot point to a source for.
import { writeFileSync } from "node:fs";

const slug = (s) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const songs = [];
const relations = [];
const lineages = [];
const byKey = new Map();

function song(artist, title, year) {
  const id = `${slug(artist)}--${slug(title)}`;
  if (!byKey.has(id)) {
    byKey.set(id, { id, title, artist, year });
    songs.push(byKey.get(id));
  }
  return id;
}

// rel(borrower, source, type, element)
function rel(from, to, type, element) {
  relations.push({ from, to, type, ...(element ? { element } : {}), source: "seed" });
}

function lineage(name, root) {
  lineages.push({ id: slug(name), name, root });
}

// ── The Amen break ────────────────────────────────────────────────
const amen = song("The Winstons", "Amen, Brother", 1969);
rel(song("Mantronix", "King of the Beats", 1988), amen, "sample", "drum break");
rel(song("N.W.A", "Straight Outta Compton", 1988), amen, "sample", "drum break");
rel(song("Shy FX & UK Apache", "Original Nuttah", 1994), amen, "sample", "drum break");
rel(song("Oasis", "D'You Know What I Mean?", 1997), amen, "sample", "drum break");
lineage("The Amen break", amen);

// ── Funky Drummer ─────────────────────────────────────────────────
const funky = song("James Brown", "Funky Drummer", 1970);
rel(song("Public Enemy", "Fight the Power", 1989), funky, "sample", "drum break");
rel(song("Sinéad O'Connor", "I Am Stretched on Your Grave", 1990), funky, "sample", "drum break");
rel(song("LL Cool J", "Mama Said Knock You Out", 1990), funky, "sample", "drum break");
rel(song("George Michael", "Freedom! '90", 1990), funky, "sample", "drum loop");
lineage("Funky Drummer", funky);

// ── Under Pressure → Ice Ice Baby ─────────────────────────────────
const underPressure = song("Queen & David Bowie", "Under Pressure", 1981);
rel(song("Vanilla Ice", "Ice Ice Baby", 1990), underPressure, "sample", "bassline riff");
rel(song("My Chemical Romance & The Used", "Under Pressure", 2005), underPressure, "cover");
lineage("Under Pressure", underPressure);

// ── Pastime Paradise → Gangsta's Paradise → Amish Paradise ────────
const pastime = song("Stevie Wonder", "Pastime Paradise", 1976);
const gangsta = song("Coolio feat. L.V.", "Gangsta's Paradise", 1995);
rel(gangsta, pastime, "interpolation", "chorus melody and instrumental");
rel(song('"Weird Al" Yankovic', "Amish Paradise", 1996), gangsta, "cover", "parody");
lineage("Pastime Paradise", gangsta);

// ── Every Breath You Take → I'll Be Missing You ───────────────────
const everyBreath = song("The Police", "Every Breath You Take", 1983);
const missingYou = song("Puff Daddy & Faith Evans feat. 112", "I'll Be Missing You", 1997);
rel(missingYou, everyBreath, "sample", "guitar riff");
rel(missingYou, everyBreath, "interpolation", "chorus melody");
lineage("Every Breath You Take", missingYou);

// ── Good Times → Rapper's Delight ─────────────────────────────────
const goodTimes = song("Chic", "Good Times", 1979);
rel(song("The Sugarhill Gang", "Rapper's Delight", 1979), goodTimes, "replay", "bassline");
rel(song("Grandmaster Flash", "The Adventures of Grandmaster Flash on the Wheels of Steel", 1981), goodTimes, "sample", "bassline");
lineage("Good Times", goodTimes);

// ── Super Freak ───────────────────────────────────────────────────
const superFreak = song("Rick James", "Super Freak", 1981);
rel(song("MC Hammer", "U Can't Touch This", 1990), superFreak, "sample", "main riff");
const superFreaky = song("Nicki Minaj", "Super Freaky Girl", 2022);
rel(superFreaky, superFreak, "sample", "main riff");
rel(superFreaky, superFreak, "interpolation", "chorus hook");
lineage("Super Freak", superFreak);

// ── Grandma's Hands → No Diggity ──────────────────────────────────
rel(song("Blackstreet feat. Dr. Dre", "No Diggity", 1996), song("Bill Withers", "Grandma's Hands", 1971), "sample", "vocal snippet and piano");
lineage("Grandma's Hands", "bill-withers--grandma-s-hands");

// ── Footsteps in the Dark → It Was a Good Day ─────────────────────
rel(song("Ice Cube", "It Was a Good Day", 1992), song("The Isley Brothers", "Footsteps in the Dark", 1977), "sample", "instrumental loop");
lineage("Footsteps in the Dark", "ice-cube--it-was-a-good-day");

// ── Shape of My Heart ─────────────────────────────────────────────
const shape = song("Sting", "Shape of My Heart", 1993);
rel(song("Nas", "The Message", 1996), shape, "sample", "guitar riff");
rel(song("Craig David feat. Sting", "Rise & Fall", 2002), shape, "sample", "guitar riff");
rel(song("Juice WRLD", "Lucid Dreams", 2018), shape, "sample", "guitar riff");
lineage("Shape of My Heart", shape);

// ── The Last Time → Bitter Sweet Symphony ─────────────────────────
const lastTime = song("The Rolling Stones", "The Last Time", 1965);
const oldham = song("The Andrew Oldham Orchestra", "The Last Time", 1966);
rel(oldham, lastTime, "cover", "orchestral version");
rel(song("The Verve", "Bitter Sweet Symphony", 1997), oldham, "sample", "string hook");
lineage("Bitter Sweet Symphony", "the-verve--bitter-sweet-symphony");

// ── Cola Bottle Baby → Harder, Better, Faster, Stronger → Stronger ─
const hbfs = song("Daft Punk", "Harder, Better, Faster, Stronger", 2001);
rel(hbfs, song("Edwin Birdsong", "Cola Bottle Baby", 1979), "sample", "keyboard riff");
rel(song("Kanye West", "Stronger", 2007), hbfs, "sample", "vocal hook");
lineage("Harder, Better, Faster, Stronger", hbfs);

// ── I Got a Woman → Gold Digger ───────────────────────────────────
rel(song("Kanye West feat. Jamie Foxx", "Gold Digger", 2005), song("Ray Charles", "I Got a Woman", 1954), "sample", "vocal line");
lineage("I Got a Woman", "ray-charles--i-got-a-woman");

// ── Kraftwerk → Planet Rock ───────────────────────────────────────
const planetRock = song("Afrika Bambaataa & the Soulsonic Force", "Planet Rock", 1982);
rel(planetRock, song("Kraftwerk", "Trans-Europe Express", 1977), "interpolation", "melody");
rel(planetRock, song("Kraftwerk", "Numbers", 1981), "replay", "drum pattern");
lineage("Planet Rock", planetRock);

// ── I Can't Go for That → Say No Go ───────────────────────────────
rel(song("De La Soul", "Say No Go", 1989), song("Hall & Oates", "I Can't Go for That (No Can Do)", 1981), "sample", "instrumental groove");
lineage("I Can't Go for That", "hall-and-oates--i-can-t-go-for-that-no-can-do");

// ── I Got The... → My Name Is ─────────────────────────────────────
rel(song("Eminem", "My Name Is", 1999), song("Labi Siffre", "I Got The...", 1975), "sample", "bass and keyboard riff");
lineage("My Name Is", "eminem--my-name-is");

// ── Juicy Fruit → Juicy ───────────────────────────────────────────
rel(song("The Notorious B.I.G.", "Juicy", 1994), song("Mtume", "Juicy Fruit", 1983), "sample", "instrumental");
lineage("Juicy", "the-notorious-b-i-g--juicy");

// ── Nuthin' but a 'G' Thang ───────────────────────────────────────
rel(song("Dr. Dre feat. Snoop Doggy Dogg", "Nuthin' but a 'G' Thang", 1992), song("Leon Haywood", "I Want'a Do Something Freaky to You", 1975), "sample", "instrumental groove");
lineage("Nuthin' but a 'G' Thang", "dr-dre-feat-snoop-doggy-dogg--nuthin-but-a-g-thang");

// ── Crazy in Love ─────────────────────────────────────────────────
rel(song("Beyoncé feat. Jay-Z", "Crazy in Love", 2003), song("The Chi-Lites", "Are You My Woman? (Tell Me So)", 1970), "sample", "horn hook");
lineage("Crazy in Love", "beyonce-feat-jay-z--crazy-in-love");

// ── Boadicea → Ready or Not ───────────────────────────────────────
rel(song("Fugees", "Ready or Not", 1996), song("Enya", "Boadicea", 1987), "sample", "vocal backdrop");
lineage("Ready or Not", "fugees--ready-or-not");

// ── Thank You → Stan ──────────────────────────────────────────────
rel(song("Eminem feat. Dido", "Stan", 2000), song("Dido", "Thank You", 1998), "sample", "chorus");
lineage("Stan", "eminem-feat-dido--stan");

// ── Gimme! Gimme! Gimme! → Hung Up ────────────────────────────────
rel(song("Madonna", "Hung Up", 2005), song("ABBA", "Gimme! Gimme! Gimme! (A Man After Midnight)", 1979), "sample", "synth hook");
lineage("Hung Up", "madonna--hung-up");

// ── You Spin Me Round → Right Round ───────────────────────────────
rel(song("Flo Rida feat. Kesha", "Right Round", 2009), song("Dead or Alive", "You Spin Me Round (Like a Record)", 1984), "interpolation", "chorus hook");
lineage("Right Round", "flo-rida-feat-kesha--right-round");

// ── 34 Ghosts IV → Old Town Road → remix ──────────────────────────
const otr = song("Lil Nas X", "Old Town Road", 2018);
rel(otr, song("Nine Inch Nails", "34 Ghosts IV", 2008), "sample", "banjo loop");
rel(song("Lil Nas X feat. Billy Ray Cyrus", "Old Town Road (Remix)", 2019), otr, "remix");
lineage("Old Town Road", otr);

// ── Tainted Love ──────────────────────────────────────────────────
const taintedOrig = song("Gloria Jones", "Tainted Love", 1964);
const taintedSoftCell = song("Soft Cell", "Tainted Love", 1981);
rel(taintedSoftCell, taintedOrig, "cover");
rel(song("Marilyn Manson", "Tainted Love", 2001), taintedOrig, "cover");
rel(song("Rihanna", "SOS", 2006), taintedSoftCell, "sample", "synth riff");
lineage("Tainted Love", taintedSoftCell);

// ── Hallelujah ────────────────────────────────────────────────────
const hallelujah = song("Leonard Cohen", "Hallelujah", 1984);
rel(song("John Cale", "Hallelujah", 1991), hallelujah, "cover");
rel(song("Jeff Buckley", "Hallelujah", 1994), hallelujah, "cover", "after John Cale's arrangement");
lineage("Hallelujah", hallelujah);

// ── Classic covers ────────────────────────────────────────────────
rel(song("Whitney Houston", "I Will Always Love You", 1992), song("Dolly Parton", "I Will Always Love You", 1974), "cover");
lineage("I Will Always Love You", "dolly-parton--i-will-always-love-you");

rel(song("Sinéad O'Connor", "Nothing Compares 2 U", 1990), song("The Family", "Nothing Compares 2 U", 1985), "cover");
lineage("Nothing Compares 2 U", "sinead-o-connor--nothing-compares-2-u");

rel(song("John Lennon", "Stand by Me", 1975), song("Ben E. King", "Stand by Me", 1961), "cover");
lineage("Stand by Me", "ben-e-king--stand-by-me");

rel(song("Johnny Cash", "Hurt", 2002), song("Nine Inch Nails", "Hurt", 1994), "cover");
lineage("Hurt", "johnny-cash--hurt");

rel(song("The Jimi Hendrix Experience", "All Along the Watchtower", 1968), song("Bob Dylan", "All Along the Watchtower", 1967), "cover");
lineage("All Along the Watchtower", "bob-dylan--all-along-the-watchtower");

rel(song("Weezer", "Africa", 2018), song("Toto", "Africa", 1982), "cover");
lineage("Africa", "toto--africa");

rel(song("Mark Ronson feat. Amy Winehouse", "Valerie", 2007), song("The Zutons", "Valerie", 2006), "cover");
lineage("Valerie", "the-zutons--valerie");

// ── Integrity checks ──────────────────────────────────────────────
const ids = new Set(songs.map((s) => s.id));
for (const r of relations) {
  for (const k of ["from", "to"]) if (!ids.has(r[k])) throw new Error(`Unknown song id in relation: ${r[k]}`);
  const a = byKey.get(r.from), b = byKey.get(r.to);
  if (a.year < b.year) throw new Error(`Borrower older than source: ${a.title} (${a.year}) -> ${b.title} (${b.year})`);
}
for (const l of lineages) if (!ids.has(l.root)) throw new Error(`Unknown lineage root: ${l.root}`);

writeFileSync(
  new URL("../data/seed.json", import.meta.url),
  JSON.stringify({ songs, relations, lineages }, null, 2) + "\n",
);
console.log(`Wrote ${songs.length} songs, ${relations.length} relations, ${lineages.length} lineages`);
