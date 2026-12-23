import { writeChoruses, writeSong, readBack } from "../src/lib/pipeline";
import { BriefSchema } from "../src/lib/types";
const B: Record<string, unknown> = {
 party:{situation:"party",era:"current_panindia",mix:"light",singers:"duet",lyricVibe:"genz",mood:"Explosive, energetic, playful, fearless",theme:"Create a massive, high-energy Telugu independent pop party anthem. The story is about a young guy and girl who enter a party and instantly become the center of attention. They tease each other, show off their dance moves and create an electric atmosphere. Everyone around them joins the celebration. Build the entire song around one unique, ridiculously catchy Telugu hook that listeners can sing after hearing it just once.",notes:"130 BPM groove, massive electronic bass, dhol, tasha. Avoid cringe slang, forced rhymes, generic lyrics."},
 love:{situation:"first_love",era:"twentytens_modern",mix:"heavy",singers:"duet",lyricVibe:"millennial",mood:"High energy, playful, flirtatious",theme:"A fun, energetic Telugu Indi-Pop song about a young man who falls head over heels for a beautiful girl. He is completely mesmerized by her smile, eyes, attitude and playful nature. Their chemistry is full of teasing, flirting, confidence and excitement.",notes:"122-128 BPM"},
 sad:{situation:"breakup",era:"nineties_melody",mix:"pure",singers:"male",lyricVibe:"genz",theme:"He sees her wedding invitation"},
};
async function main(){
 const k=process.argv[2];
 const t0=Date.now(); const el=()=>`${Math.round((Date.now()-t0)/1000)}s`;
 if(k==="reader"){
  const r=await readBack(["నువ్వే నా vibe ఓ పిల్లా","నా చూపుల drop నీ అల్లరి కళ్ళా","గచ్చిబౌలి rodla మీద","మనసంతా crazy scene కదా","EMI message తో mind blank","dreams అన్నీ నిజమే కాన్","వేటూ చూపు, బీటు మోత!","నేనొస్తే చాలు మాట ఆపేస్తావు","నేనెళ్తే చాలు వెనక్కి చూస్తావు","మీ ఫ్రెండ్సందరికీ తెలిసిపోయింది","నీకొక్కదానికే తెలియదంటావు"]);
  for(const l of r.lines)console.log(l.n,l.ok,l.literal_english,"|",l.problem);console.log(r.what_the_song_says,el());return;
 }
 const b=BriefSchema.parse(B[k]);
 const set=await writeChoruses(b,"",[],s=>console.log("..",s,el()));
 console.log("STORY:",set.scene.story_english,"\n",set.scene.story_telugu);
 set.choruses.forEach((c,i)=>console.log(`\n#${i+1} ${c.idea}\n`+c.lines.map(l=>`${l.singer}: ${l.telugu}  = ${l.meaning}`).join("\n")));
 const song=await writeSong(b,set.scene,set.choruses[Number(process.argv[3] ?? 1) - 1],s=>console.log("..",s,el()));
 console.log("\nTITLE",song.lyrics.title,song.lyrics.arrangement.join(" "));
 song.lyrics.sections.forEach(s=>console.log(`[${s.id}]\n`+s.lines.map(l=>`${l.telugu} {${l.syllables}} = ${l.meaning}`).join("\n")));
 console.log(JSON.stringify(song.critique,null,1),JSON.stringify(song.musicStyle),el());
}
main().catch(e=>{console.error("FAILED",e.message);process.exit(1)});
