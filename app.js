const app = document.getElementById('app');
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const search = query => 'https://www.google.com/search?q=' + encodeURIComponent(query);
let DATA, K, ALL=[], PHOTO={}, ROOM={units:[]}, HOWTO={guides:{},items:{}}, KITS=[], BINS=[];
// Loan rules: how long a loan is, what time it's due (always 6 p.m.), and the last return day of the semester
// the last resort if IDeATe's calendar was never read or doesn't reach a day: Lending's usual week
let POLICY={loanDays:3,dueTime:'18:00',semesterEnd:'',semesterName:'semester',week:{mon:['10:00','20:00'],tue:['10:00','20:00'],wed:['10:00','20:00'],thu:['10:00','20:00'],fri:['10:00','20:00'],sat:['12:00','20:00'],sun:['12:00','20:00']},hours:'Usually weekdays 10 a.m. to 8 p.m. and weekends noon to 8 p.m. Check IDeATe\u2019s calendar for breaks'};
const timeWords=t=>{const [h,m]=String(t||'18:00').split(':').map(Number);if(h===12&&!m)return 'noon';return (h%12||12)+(m?':'+String(m).padStart(2,'0'):'')+(h<12?' a.m.':' p.m.')};
// Semesters, breaks and due-back days are worked out from IDeATe's calendar (calTerms). policy.json is only a saved
// copy used where the calendar doesn't reach.
// Lending's hours come from IDeATe's own space calendar (hours.json, copied twice a day by a GitHub Action). Each day
// has blocks [opens, closes, what the calendar says]; an empty day is closed. What a block says decides the kind of
// day: normal loans, everything due back, pickups only, returns only, by request (summer and before a semester), closed.
let HOURS=null;
const isoOf=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const minsOf=t=>{const [h,m]=String(t).split(':').map(Number);return h*60+(m||0)};
const hoursFresh=()=>!!(HOURS&&HOURS.days&&Object.prototype.hasOwnProperty.call(HOURS.days,isoOf(new Date())));
const dayKind=label=>/clos/i.test(label)?'closed':/due back/i.test(label)?'due':/pickups? only/i.test(label)?'pickups':/returns? only/i.test(label)?'returns':/by request/i.test(label)?'request':'open';
function dayInfo(iso){
  if(!hoursFresh()||!Object.prototype.hasOwnProperty.call(HOURS.days,iso))return undefined;
  const all=HOURS.days[iso]||[],blocks=all.filter(b=>dayKind(b[2])!=='closed'),label=(blocks[0]||all[0]||[])[2]||'';
  const dl=(label.match(/DEADLINE:\s*([^)]*)/i)||[])[1],grad=/graduating/i.test(label);
  const note=dl?'Last day to ask for gear for '+dl.replace(/\s*requests?$/i,'').toLowerCase().replace(/\bspring carnival\b/,'Spring Carnival'):grad?'Last day graduating students can borrow':'';
  return {blocks,kind:blocks.length?dayKind(label):'closed',label,note,grad};
}
const KIND_WORDS={due:'Everything is due back today',pickups:'Pickups only today',returns:'Returns only today',request:'By request only: email help@ideate.cmu.edu two business days ahead'};
const spanWords=b=>timeWords(b[0])+' to '+timeWords(b[1]);
// the next day Lending opens, said the way people say it
function nextOpening(from){
  for(let i=1;i<=120;i++){const d=new Date(from);d.setDate(d.getDate()+i);const info=dayInfo(isoOf(d));if(info===undefined)return null;if(!info.blocks.length)continue;
    const when=i===1?'tomorrow':i<7?d.toLocaleDateString([],{weekday:'long'}):d.toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'});
    return {i,text:'Opens '+when+' at '+timeWords(info.blocks[0][0])+(info.kind!=='open'&&info.kind!=='due'?' ('+({pickups:'pickups only',returns:'returns only',request:'by request'}[info.kind])+')':'')}}
  return null;
}
// open or closed right now, from IDeATe's calendar (or, if it can't be read, the saved usual week)
function todayLine(){
  const now=new Date(),today=isoOf(now),nowM=now.getHours()*60+now.getMinutes(),info=dayInfo(today);
  if(info){
    const cur=info.blocks.find(b=>nowM>=minsOf(b[0])&&nowM<minsOf(b[1])),later=info.blocks.find(b=>minsOf(b[0])>nowM),extra=[];
    if(info.kind!=='open'&&info.kind!=='closed'&&(cur||later))extra.push(KIND_WORDS[info.kind]);
    if(info.note&&(cur||later))extra.push(info.note);
    let text,open=false;
    if(cur){open=true;text='Open now until '+timeWords(cur[1])+(later?', then '+spanWords(later):'')}
    else if(later)text=(info.blocks.some(b=>minsOf(b[1])<=nowM)?'Closed for a bit. Back at ':'Opens today at ')+timeWords(later[0]);
    else{const n=nextOpening(now);text=(info.staff&&info.note?info.note+'. ':'Closed now. ')+(n?n.text:'')}
    return {open,text:[text.trim().replace(/\.$/,'')].concat(extra).join('. ')};
  }
  if(POLICY.now&&POLICY.now.kind!=='request')return {open:false,text:POLICY.now.text};
  const W=POLICY.week;if(!W||!Object.keys(W).length)return POLICY.now?{open:false,text:POLICY.now.text}:null;
  const keys=['sun','mon','tue','wed','thu','fri','sat'],hrs=W[keys[now.getDay()]];
  if(hrs&&nowM>=minsOf(hrs[0])&&nowM<minsOf(hrs[1]))return {open:true,text:'Open now until '+timeWords(hrs[1])};
  if(hrs&&nowM<minsOf(hrs[0]))return {open:false,text:'Opens today at '+timeWords(hrs[0])};
  for(let i=1;i<=7;i++){const d=new Date(now);d.setDate(d.getDate()+i);const h=W[keys[d.getDay()]];if(!h)continue;
    return {open:false,text:'Closed now. Opens '+(i===1?'tomorrow':d.toLocaleDateString([],{weekday:'long'}))+' at '+timeWords(h[0])}}
  return {open:false,text:'Closed now.'};
}
// the rules page: this week day by day, then what's coming (due-back days, breaks, returns-only and pickups-only days, deadlines)
function hoursHtml(){
  if(!dayInfo(isoOf(new Date())))return '';
  const now=new Date(),rows=[],soon=[];
  for(let i=0;i<7;i++){const d=new Date(now);d.setDate(d.getDate()+i);const info=dayInfo(isoOf(d));if(!info)break;
    rows.push('<tr'+(i===0?' class="today"':'')+'><td>'+esc(i===0?'Today':d.toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'}))+'</td><td>'+esc(info.blocks.length?info.blocks.map(spanWords).join(', '):'Closed')+'</td><td>'+esc(info.blocks.length&&info.kind!=='open'?{due:'Everything due back',pickups:'Pickups only',returns:'Returns only',request:'By request'}[info.kind]:info.staff?info.note:'')+'</td></tr>')}
  let run=null;const flush=()=>{if(run){soon.push(run);run=null}};
  const fmt=s=>new Date(s+'T12:00').toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
  for(let i=1;i<=90;i++){const d=new Date(now);d.setDate(d.getDate()+i);const iso=isoOf(d),info=dayInfo(iso);if(!info)break;
    const weekend=d.getDay()===0||d.getDay()===6,k=info.kind==='closed'?(weekend&&!run?null:'closed'):info.kind==='open'?null:info.kind;
    if(info.note)soon.push({from:iso,to:iso,kind:'note',note:info.note});
    if(k&&k!=='due'){if(run&&run.kind===k)run.to=iso;else{flush();run={from:iso,to:iso,kind:k}}}
    else{if(!(weekend&&run&&run.kind==='closed'&&info.kind==='closed'))flush();if(k==='due'&&!info.grad)soon.push({from:iso,to:iso,kind:'due'})}}
  flush();
  const words={closed:'Closed',pickups:'Pickups only',returns:'Returns only',request:'By request only',due:'Everything due back'};
  const list=soon.filter(x=>!(x.kind==='closed'&&x.from===x.to&&[0,6].includes(new Date(x.from+'T12:00').getDay()))).slice(0,10);
  return '<table class="rules-dates hours-week"><tbody>'+rows.join('')+'</tbody></table>'
    +(list.length?'<h3>Coming up</h3><table class="rules-dates"><tbody>'+list.map(x=>'<tr><td>'+esc(fmt(x.from)+(x.to!==x.from?' to '+fmt(x.to).replace(/^\w+, /,''):''))+'</td><td>'+esc(x.kind==='note'?x.note:words[x.kind])+'</td></tr>').join('')+'</tbody></table>':'')
    +'<p class="tool-note">From IDeATe’s own calendar.</p>';
}
function todayHtml(){const t=todayLine();return '<p class="today-line'+(t?(t.open?' is-open':' is-closed'):'')+'"><a href="#rules">Hours and borrowing rules</a>'+(t?'<span>'+esc(t.text.replace(/\.$/,''))+'.</span>':'')+'</p>'}
// Semesters from IDeATe's calendar: a semester runs from its first normal day to the last due-back day before a long
// gap (two weeks or more with no normal days). Summer is the stretch of by-request days. A break is the stretch after a
// due-back day until normal days come back. Names come from the month (Lending's calendar doesn't name them).
function calTerms(){
  const days=Object.keys(HOURS.days).sort(),kinds=days.map(d=>{const i=dayInfo(d);return i?(i.grad?'open':i.kind):'closed'});
  const gap=(i,want)=>{for(let j=i+1;j<days.length&&j<=i+14;j++)if(want.includes(kinds[j]))return j;return -1};
  const mon=s=>Number(s.slice(5,7)),plus=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return isoOf(d)};
  const brName=s=>({10:'fall break',11:'Thanksgiving break',3:'spring break',4:'Spring Carnival'})[mon(s)]||'the break';
  const loanOf=i=>{for(let j=i;j<days.length;j++){const m=((HOURS.days[days[j]]||[])[0]||[])[2]?.match(/(\d+)-day loan/i);if(m)return Number(m[1])}return 3};
  const out=[];let i=0;
  while(i<days.length){
    const k=kinds[i];
    if(k==='request'){let j=i,last=i;while(j<days.length&&(kinds[j]==='request'||(kinds[j]==='closed'&&gap(j,['request'])>-1))){if(kinds[j]==='request')last=j;j++}
      out.push({season:'summer',year:Number(days[i].slice(0,4)),name:'summer',start:days[i],end:days[last],mode:'request',loanDays:3,dueTime:'18:00',breaks:[]});i=j;continue}
    if(k==='open'||k==='due'||k==='returns'||k==='pickups'){
      const start=i,breaks=[];let j=i,end=-1;
      while(j<days.length){
        if(kinds[j]==='due'){const back=gap(j,['open']);
          if(back<0){end=j;break}
          if(back>j+1)breaks.push({name:brName(days[j+1]),start:days[j+1],end:days[back-1]});
          j=back;continue}
        if(kinds[j]==='request')break;
        j++}
      if(end<0){i=j;continue}   // runs past the end of the calendar: the saved copy covers it
      const m=mon(days[start]),season=m>=8?'fall':m<=4?'spring':mon(days[end])>=8?'fall':'spring';
      out.push({season,year:Number(days[start].slice(0,4)),name:season+' semester',start:days[start],end:days[end],mode:'loans',loanDays:loanOf(start),dueTime:'18:00',breaks,fromCal:!out.length&&(new Date(days[start]+'T12:00')-new Date(days[0]+'T12:00'))/864e5<=7});
      i=end+1;continue}
    i++}
  return out;
}
function applyTerm(){
  if(!Array.isArray(POLICY.terms)||!POLICY.terms.length)return;
  const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),today=iso(new Date());
  const t=POLICY.terms.find(x=>x.start&&x.end&&x.start<=today&&today<=x.end);
  const nice=s=>new Date(s+'T12:00').toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'}),after=s=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+1);return iso(d)};
  if(!t){const next=POLICY.terms.filter(x=>x.start>today).sort((a,b)=>a.start<b.start?-1:1)[0];
    const now=POLICY.between==='loans'||!next?null:{kind:'closed',text:'Nothing goes out between semesters'+(next?'. Borrowing starts again '+nice(next.start)+'.':'.')};
    POLICY={...POLICY,semesterEnd:'',semesterName:'semester',cutoffWhy:'',cutoffs:[],now};return}
  const brk=(t.breaks||[]).find(b=>b.start&&b.start<=today&&today<=(b.end||b.start));
  const now=brk?{kind:'break',text:'It\u2019s '+brk.name+': nothing goes out until '+nice(after(brk.end||brk.start))+'.'}:t.mode==='request'?{kind:'request',text:'Over the summer, borrowing is by request only, for classes and departments. Email help@ideate.cmu.edu two business days before you need it.'}:null;
  // every return-by day left this semester: the day before each break, and the semester's last return day
  const dayBefore=s=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()-1);return iso(d)};
  const cutoffs=(t.breaks||[]).filter(b=>b.start&&b.name).map(b=>({date:dayBefore(b.start),why:'the day before '+b.name})).concat([{date:t.end,why:'the end of the '+(t.name||'semester')}])
    .filter(c=>c.date>=today).sort((a,b)=>a.date<b.date?-1:1);
  // IDeATe's calendar knows the real due-back days (the day before a break, the end of the semester): they win where it reaches
  if(hoursFresh()){const days=Object.keys(HOURS.days).sort(),lastCal=days[days.length-1],cal=[];
    for(const iso of days){if(iso<today||iso>t.end)continue;const info=dayInfo(iso);if(!info||info.kind!=='due'||info.grad)continue;
      const brk=(t.breaks||[]).find(b=>b.start&&b.start>iso&&(new Date(b.start+'T12:00')-new Date(iso+'T12:00'))/864e5<=10);
      cal.push({date:iso,why:brk?'the day before '+brk.name:iso>=t.end||(new Date(t.end+'T12:00')-new Date(iso+'T12:00'))/864e5<=3?'the end of the '+(t.name||'semester'):'Lending’s due-back day'})}
    if(cal.length){const rest=cutoffs.filter(c=>c.date>lastCal);cutoffs.splice(0,cutoffs.length,...cal.filter(c=>c.date<=(t.end>lastCal?lastCal:'9999')).concat(rest));}}
  if(!cutoffs.length)cutoffs.push({date:t.end,why:'the end of the '+(t.name||'semester')});
  POLICY={...POLICY,loanDays:t.loanDays||POLICY.loanDays,dueTime:t.dueTime||POLICY.dueTime,semesterEnd:cutoffs[0].date,semesterName:t.name||'semester',cutoffWhy:cutoffs[0].why,cutoffs,now,hours:t.hours||POLICY.hours,week:t.week||POLICY.week};
}
// how many loan days are really left: the usual loan, or fewer when the semester ends first
function loanDaysLeft(){const end=semesterEndDate(),days=Number(POLICY.loanDays)||3;if(!end||end<new Date())return days;const a=new Date();a.setHours(0,0,0,0);const b=new Date(end);b.setHours(0,0,0,0);return Math.min(days,Math.max(0,Math.round((b-a)/864e5)))}
const semesterEndDate=()=>{if(!POLICY.semesterEnd)return null;const [h,m]=String(POLICY.dueTime||'18:00').split(':').map(Number);const d=new Date(POLICY.semesterEnd+'T00:00');if(Number.isNaN(d.getTime()))return null;d.setHours(h||18,m||0,0,0);return d};
const dayWords=d=>d.toLocaleDateString([], {weekday:'long',month:'long',day:'numeric'});
const MODEL_CHOICES={
  'Scarlett 2i2 Audio Interface':{hint:'The generation is printed on the device or can be identified by the front panel and serial number.',options:[['1st generation','https://downloads.focusrite.com/focusrite/scarlett-1st-gen/scarlett-2i2-1st-gen'],['2nd generation','https://downloads.focusrite.com/focusrite/scarlett-2nd-gen/scarlett-2i2-2nd-gen'],['3rd generation','https://downloads.focusrite.com/focusrite/scarlett-3rd-gen/scarlett-2i2-3rd-gen'],['4th generation','https://userguides.focusrite.com/hc/en-gb/sections/19640363031570-Scarlett-2i2-4th-Gen-User-Guide']]},
  'Audio Mixer ProFX16':{hint:'Look for ProFX16v2 or ProFX16v3 on the mixer label.',options:[['ProFX16v2 (PDF)','https://r2.gear4music.com/media/33/332314/download_332314.pdf'],['ProFX16v3 (PDF)','https://mackie.com/img/file_resources/ProFXv3_Series_OM2024July.pdf']]},
  'Fostex 6301 Powered Speakers':{hint:'Look at the rear label for the complete suffix, such as 6301N. Different suffixes have different inputs.',options:[['6301N series','https://www.fostex.jp/cms/wp-content/uploads/6301N_Manual_EN72-1.pdf'],['Another 6301 version','https://www.fostex.jp/en/support/manual/']]},
  'Alesis Multimix4 4-Channel Mixer':{hint:'Use this guide only if the faceplate says MultiMix 4 USB FX.',options:[['MultiMix 4 USB FX','https://www.alesis.com/products/view/multimix-4-usb-fx']]}
};
const TIPS={
  'Measuring Tape - 16\'':['The small movement in the end hook compensates for measuring from an outside edge versus pushing against an inside surface. Do not bend it tight.','Keep the blade straight and read the mark square on to avoid parallax. Mark a small V with its point at the measurement.','For an inside span, measure from both ends toward a clear reference if the tape case makes the final inch hard to read. Record the unit and measure twice.'],
  'Digital Caliper':['Close the jaws gently and zero the display before measuring.','Use the large jaws for outside dimensions, small jaws for inside dimensions, and depth rod for holes or recesses.','Do not squeeze soft parts; pressure can change the reading.'],
  'Behringer S16 Digital Stage Box':['AES50 uses an Ethernet-style connector, but it is not a normal network connection. Connect only to compatible AES50 equipment.'],
  'Scarlett 2i2 Audio Interface':['For a microphone, use the mic input and enable 48V only if that microphone requires phantom power. For a guitar, select instrument input.'],
  'Photo & Video/Tripods':['Keep one leg under a heavy camera or lens when aiming downward. Check the quick-release plate is locked before stepping away.'],
  'Soft Tech/Sewing Machines':['Raise the presser foot before threading the upper path so thread can seat between the tension discs. Test tension on scrap from the same fabric.'],
  'Audio/Field Recorders':['Watch the level meter for peaks and listen with headphones. A meter can show signal while wind or handling noise ruins the take.'],
  'Lighting/Projectors':['Set the projector square to the screen before using keystone correction; this preserves more of the image resolution.']
};
const INTRO={
  'Audio/Accessories':'An audio accessory for connecting, positioning, or controlling a recording setup. Match its connector or mounting size to the main device.',
  'Audio/Cables':'An audio cable for connecting a source to a recorder, mixer, amplifier, or speaker. Check the plug on both ends and the signal type.',
  'Audio/Cassette Players':'A portable cassette player for listening to or transferring analog tapes. Check the power source and output before borrowing.',
  'Audio/Other':'A portable field recorder for capturing sound away from a computer. Check the card, power, inputs, and monitoring setup.',
  'Audio/Headphones':'Headphones for monitoring audio while recording, editing, or listening. Check the plug size and try them at a low volume.',
  'Audio/Instruments':'An electronic instrument or controller for making sound or sending music data. Check its power and audio or MIDI outputs.',
  'Audio/Interfaces':'A device that brings microphones or instruments into a computer for recording. Check the host connection and input type.',
  'Audio/MIDI Controllers':'A controller that sends MIDI messages to software or another instrument. It needs a sound source to be heard.',
  'Audio/Microphones':'A microphone for capturing voice, instruments, or ambient sound. Check the connector and required power.',
  'Audio/Mixers':'A mixer for combining and routing audio sources. Plan the inputs, outputs, and cables before setup.',
  'Audio/Speakers':'A speaker for playing back audio. Check power, input connector, and mounting before use.',
  'Cables & More/Audio Adapters':'An adapter between audio plug sizes or connector types. Check whether each side is an input or output and whether the signal is mono or stereo.',
  'Cables & More/Audio Cables':'A cable for carrying an audio signal between devices. Check plug sizes, signal type, and length before borrowing.',
  'Cables & More/Adapters':'An adapter between different device connectors. Check both ends and the direction of the signal or power.',
  'Cables & More/Batteries':'Rechargeable cells for compatible equipment. Check the size, chemistry, charge state, and device requirements.',
  'Cables & More/Ethernet Cables':'A network cable for connecting compatible Ethernet devices. Check length and the equipment at both ends.',
  'Cables & More/HDMI Adapters':'An HDMI adapter or splitter for a display setup. Check input and output direction; identical plugs do not guarantee conversion.',
  'Cables & More/Laser Pointers':'A handheld pointer for presentations. Keep the beam away from eyes and reflective surfaces.',
  'Cables & More/MIDI Cables':'A five-pin MIDI cable for sending performance data between compatible music devices. It does not carry audio.',
  'Cables & More/Mini DisplayPort Adapters':'An adapter for a Mini DisplayPort video output. Check display input and any direction or resolution limits.',
  'Cables & More/Mini DisplayPort Cables':'A video cable for a device with Mini DisplayPort. Check the display input at the other end.',
  'Cables & More/RCA Cables':'An analog audio cable with RCA and 1/8-inch connections. Check which plug goes to each device.',
  'Cables & More/SD Card Readers':'A reader for moving photos or recordings from a compatible memory card to a computer.',
  'Cables & More/Thunderbolt Adapters':'An adapter between Thunderbolt generations. Check the host, cable, device, and supported direction.',
  'Cables & More/Thunderbolt Cables':'A Thunderbolt cable for compatible high-speed devices. Check connector generation and required length.',
  'Cables & More/USB Cables':'A USB cable for connecting devices or power. Check both plug shapes and whether the cable supports the data or charging rate you need.',
  'Cables & More/USB Adapters':'A USB adapter for connecting a computer or device with a different port. Check host compatibility and data direction.',
  'Cables & More/USB Power Supplies':'A USB power source for compatible devices. Match its output rating and connector to the device label.',
  'Cables & More/Wagons':'A collapsible wagon for moving equipment. Check its rated load and keep heavy items low.',
  'Cables & More/SD Cards':'Removable storage for compatible cameras, recorders, or computers. Check required capacity and speed class.',
  'Computing/Accessories':'A computer accessory for connecting peripherals or displays. Check the host port and any driver or power requirement.',
  'Computing/Cables':'A cable for extending or connecting a computer peripheral. Check the USB connector and whether the device needs extra power.',
  'Computing/Peripherals':'A computer peripheral for input, storage, or control. Check port and software compatibility.',
  'Computing/Other':'A portable computing device. Check power, storage, apps, and any sign-in required for your project.',
  'Lighting/Accessories':'A lighting or presentation accessory. Check that it fits the light, projector, or stand you plan to use.',
  'Lighting/Augmented Reality Systems':'An interactive display or tracking system. Confirm the exact kit, computer compatibility, and clear setup area with staff.',
  'Lighting/DMX Lighting Control':'A controller or interface for DMX lighting. Confirm fixture addresses and cable types before setup.',
  'Photo & Video/Accessories':'A camera or video accessory for mounting, adapting, powering, or shaping a shot. Check the exact fit with your camera and support.',
  'Photo & Video/DVD Players':'A disc player for showing video on a compatible display. Check the disc format and output connection.',
  'Photo & Video/Peripherals':'A control pad for stop-motion or camera software. Check computer and application compatibility.',
  'Photo & Video/Lenses':'An interchangeable camera lens. Confirm the lens mount and camera compatibility before attaching it.',
  'Photo & Video/Stands':'A support for a camera, backdrop, or related equipment. Check its mount and load rating.',
  'Photo & Video/Tripods':'A three-legged camera support for stable photos or video. Check the head, quick-release plate, and load rating.',
  'Shop & Tools/Hand Tools':'A hand tool for gripping, turning, or cutting material. Choose the correct size and secure the workpiece.',
  'Shop & Tools/Accessories':'A charger for compatible tool batteries. Match the battery model before connecting it.',
  'Shop & Tools/Hammers':'A hammer for driving fasteners or shaping material. Use the right head for the work and wear eye protection.',
  'Shop & Tools/Heat Guns':'A hot-air tool for heat-shrink, softening, or forming materials. Work on a heat-safe surface with appropriate ventilation.',
  'Shop & Tools/Impact Drivers':'A powered driver for screws and fasteners. Use impact-rated bits and a compatible charged battery.',
  'Shop & Tools/Levels':'A level and ruler for checking alignment and dimensions. Read the bubble at eye level.',
  'Shop & Tools/Rotary Tool Accessories':'An attachment for a compatible rotary tool. Match the mandrel, speed rating, and material before use.',
  'Shop & Tools/Measuring Tapes':'A retractable 16-foot tape for measuring parts, furniture, and room layouts. Record measurements with units and check them twice.',
  'Shop & Tools/Power Supplies':'An adjustable power source for testing circuits. Set current limits and verify polarity before enabling the output.',
  'Shop & Tools/Screwdrivers':'A screwdriver set for fasteners of different sizes. Choose a bit that fully fits the head to avoid stripping it.',
  'Shop & Tools/Socket Sets':'A socket set for turning nuts and bolts. Match the socket to the fastener and seat it fully before applying force.',
  'Soft Tech/Accessories':'A soft fabrication accessory. Check heat, water, or machine compatibility before using it on finished fabric.',
  'Soft Tech/Steamers':'A garment or fabric steamer for relaxing wrinkles. Check the water and heat instructions for the exact model.',
  'Soft Tech/Cricut Accessories':'A tool or consumable for a compatible Cricut cutter. Check the machine, material, and tool setting before a test cut.',
  'Soft Tech/Sewing Accessories':'A sewing accessory for guiding fabric, forming stitches, or preparing a seam. Check fit with the machine and fabric.',
  'Virtual Reality/VR Accessories':'An accessory for tracking, control, or sensing in an interactive setup. Confirm the required host, software, and cables.',
  'Virtual Reality/Other':'A virtual reality kit with headset and tracking components. Confirm its exact version and every required part at checkout.'
};
function introFor(k){
  const named={'USB C to A Adapter':'An adapter for connecting a USB-A peripheral to a compatible USB-C host. Check data and power support before use.','Lighting Gel Kit':'Colored sheets for changing the look of a light. Keep them clear of hot surfaces and use suitable clamps.'};
  const how=howtoFor(k), lead=(how&&how.what)||named[k.n]||INTRO[k.c+'/'+k.t]||'Listed under '+k.t+' in the '+categoryName(k.c)+' collection.';
  const note=k.d?String(k.d).trim().replace(/\.$/,''):'';          // the short note staff wrote ("Mounts on a camera, 2 XLR inputs") becomes its own sentence
  return lead+(note?' '+note.charAt(0).toUpperCase()+note.slice(1)+'.':'');
}
const CATEGORY_NAME = {'Cables & More':'Cables & Accessories','Lighting':'Lighting & Projection','Soft Tech':'Soft Technologies'};
const categoryName = c => CATEGORY_NAME[c] || c;
// "Good for" lines for the things the inventory file has none for: by exact name first, then by type. Written from what
// each thing is, so the good-for search and the item page cover (nearly) everything.
const GOOD_NAME = {"3.5mm to 2-Male RCA Adapter": "playing a phone or laptop through a mixer or stereo", "Behringer S16 Digital Stage Box": "running many microphones from a stage to a mixer over one cable", "Boompole": "holding a microphone over actors, out of the shot, for film sound", "DPA Clip Bass": "clipping a microphone onto a double bass", "DPA Clip Cello": "clipping a microphone onto a cello", "DPA Clip Guitar": "clipping a microphone onto a guitar", "DPA Clip Piano": "fixing a microphone inside a piano", "DPA Clip Universal": "clipping a microphone onto almost any instrument", "DPA Clip Violin": "clipping a microphone onto a violin or viola", "Headphone Amp": "several people listening on headphones at once, recording sessions", "Microphone Clip": "holding a handheld microphone on a stand", "Microphone Pop Filter": "cleaner voice recording, podcast, singing, voice-over", "Sustain Pedal": "piano-style sustain on a keyboard or synthesizer", "TM-70T Combo Tuner Metronome": "tuning an instrument, practising in time", "Zoom H4essential Field Audio Recorder": "interviews, podcast, sound effects, recording outdoors", "USB C to A Adapter": "plugging a USB-An item into a USB-C laptop", "7-in-1 USB-C Dongle": "HDMI, USB and card slots for a laptop that only has USB-C", "DisplayPort to HDMI": "connecting a desktop or laptop DisplayPort to a projector or TV", "HDMI (out) to VGA": "connecting to an older projector", "HDMI 90 F-M": "an HDMI plug in a tight space behind a screen", "Keyboard USB": "typing at a kiosk, installation or a Raspberry Pi", "MOUSE USB-C": "a mouse for a USB-C laptop", "MOUSE": "a mouse for a laptop, kiosk or Raspberry Pi", "SD to USB A-C Adapter": "getting photos, video or sound off a memory card onto a computer", "USB C to C Cable (L)": "charging and connecting USB-C devices at a distance", "USB Hub": "more USB ports for a laptop", "USB-C Hub": "more ports for a USB-C laptop", "iPad Mini": "drawing, reference, controlling apps, showing work on a small screen", "iPad Pro": "drawing, video playback, showing work, controlling apps", "Stream Deck Studio Controller": "switching scenes and triggering sounds while streaming or presenting", "USB BluRay Drive": "reading and burning Blu-ray discs", "USB DVD DRIVE": "reading and burning DVDs and CDs", "USB Memory Stick": "moving files between computers, handing in work", "NEC 3D Glasses": "watching 3D projection with the matching projector", "Phone Tripod Mount": "putting a phone on a tripod for filming or scanning", "Stage Pin (Male) to NEMA 5-15 (Female) Electrical Adaptor": "plugging ordinary equipment into theatre power", "Lighting Gel Kit": "colouring or softening a light for photo, film or stage", "5-in-1 43\" Light Reflector-Diffuser": "softer light on a face, portraits, bouncing sunlight outdoors", "A-Mount to E-Mount Lens Adapter": "using older Sony A-mount lenses on a Sony mirrorless camera", "Camera Bracket": "mounting a light or microphone beside the camera", "Canon BP-727": "a spare battery for the Canon camcorder", "Canon EOS EF - EOS R Lens Mount Adapter": "using Canon EF lenses on a Canon R camera", "Mount Adapter EF-EOS R": "using Canon EF lenses on a Canon R camera", "Canon R800 Power Adapter": "running the Canon R800 camcorder from the wall for long recordings", "E6N AC Adapter": "running a Canon camera from the wall for long shoots, time-lapse, streaming", "Gel Filters": "colouring or correcting a light for photo and film", "ICEMAN-SE External Camera Cooling Fan": "long video takes without the camera overheating", "Lightning to HDMI": "showing an iPhone or iPad on a projector or TV", "Magic Arm Clamp": "clamping a light, monitor or small camera where no stand fits", "Magic Arm Type 143": "holding a light, monitor or small camera at an odd angle", "Magic Arm Type 244": "holding a light, monitor or small camera at an odd angle", "Manfrotto 244 RC Magic Arm": "holding a light, monitor or small camera at an odd angle", "Mini Clamp Arm": "clamping a phone, action camera or small light to a table or pole", "MiniHDMI": "connecting a camera to a monitor or recorder", "Phone Mount M": "putting a phone on a tripod", "Shill Smartphone Tripod Mount": "putting a phone on a tripod", "Tripod Phone Mount": "putting a phone on a tripod", "DragonFrame Key Pad": "stop-motion animation with Dragonframe", "Backdrop Support Kit": "hanging a backdrop for portraits, product photos or green screen", "Camera Slider": "smooth sliding camera moves, product shots", "DCB107 Battery Charger": "charging the DeWalt drill and driver batteries", "SteamWave Handheld Steamer": "getting creases out of garments and hanging fabric", "Automatic Buttonhole Foot": "sewing buttonholes on the machine", "Transparent Button Hole Presser Foot": "sewing buttonholes on the machine", "Blind Stitch Foot": "invisible hems on trousers and skirts", "Bobbin Set": "spare bobbins and thread colours for the sewing machine", "Button Sewing Foot": "sewing buttons on by machine", "Crochet Hook": "crochet, pulling threads through, finishing knits", "Embroidery Foot": "free-motion embroidery and darning", "Hemmer Foot": "narrow rolled hems on light fabric", "Overedge Foot": "finishing raw edges so they do not fray", "Pinking Shears": "cutting fabric with a zigzag edge so it does not fray", "Seam Ripper": "undoing stitches, opening seams, alterations", "Sewing Thimble": "hand sewing through thick fabric", "Textile Tool Kit": "hand sewing, measuring and marking fabric", "Walking Foot": "sewing thick layers, quilting, slippery or stretchy fabric", "Wool Pressing Mat - 17\" x 24\"": "pressing seams flat, quilting", "Zipper Foot": "sewing in zips and piping", "Ironing Board": "ironing garments and pressing fabric", "HTC VIVE Kit": "room-scale VR, games, building VR projects on a PC"};
const GOOD_TYPE = {"Audio/Cables": "connecting a microphone or instrument to a mixer, recorder or interface", "Audio/Cassette Players": "playing and digitising old tapes, lo-fi sound", "Audio/Tripods": "holding a microphone on a table or the floor", "Cables & More/Adapters": "making two plugs that do not match fit together", "Cables & More/Audio Adapters": "plugging headphones, microphones or speakers into a different size of jack", "Cables & More/Audio Cables": "connecting speakers, mixers, instruments and recorders", "Cables & More/Batteries": "powering a device away from a wall socket", "Cables & More/Ethernet Cables": "a wired internet connection, steadier than wifi for streaming", "Cables & More/HDMI Adapters": "connecting a laptop, phone or camera to a projector or monitor", "Cables & More/Laser Pointers": "pointing at slides during a presentation or critique", "Cables & More/MIDI Cables": "connecting keyboards, synthesizers and drum machines to each other", "Cables & More/Mini DisplayPort Adapters": "connecting an older Mac or laptop to a projector or monitor", "Cables & More/Mini DisplayPort Cables": "connecting an older Mac or laptop to a monitor", "Cables & More/RCA Cables": "connecting older audio and video gear, record players, TVs", "Cables & More/SD Card Readers": "getting photos, video or sound off a memory card onto a computer", "Cables & More/Thunderbolt Adapters": "connecting fast drives and displays to a Mac", "Cables & More/Thunderbolt Cables": "fast drives, displays and docks on a Mac", "Cables & More/USB Adapters": "plugging a USB-An item into a USB-C laptop, or the other way round", "Cables & More/USB Cables": "charging, and connecting cameras, interfaces, printers and microcontrollers to a computer", "Cables & More/USB Power Supplies": "charging or powering a USB device from the wall", "Cables & More/Wagons": "carrying a lot of equipment across campus in one trip", "Computing/Cables": "reaching a USB port that is too far away", "Computing/Speakers": "louder sound from a laptop for a small group", "Photo & Video/DVD Players": "playing a DVD on a projector or TV", "Shop & Tools/Hammers": "nails, tapping parts together, hanging work", "Shop & Tools/Hand Tools": "gripping, bending, cutting wire, tightening nuts and bolts", "Shop & Tools/Heat Guns": "heat-shrink tubing, bending plastic, removing stickers and paint", "Shop & Tools/Impact Drivers": "driving long screws into wood, building frames and stands", "Shop & Tools/Levels": "hanging work straight, checking a shelf or a camera is level", "Shop & Tools/Measuring Tapes": "measuring a room, a wall or material before you cut", "Shop & Tools/Power Supplies": "powering a circuit or motor at a set voltage while testing", "Shop & Tools/Rotary Tool Accessories": "cutting, sanding and shaping small parts with the rotary tool", "Shop & Tools/Screwdrivers": "assembling, opening cases, tightening hardware", "Shop & Tools/Socket Sets": "nuts and bolts on furniture, stands and frames", "Soft Tech/Cricut Accessories": "cutting vinyl, paper, card and fabric on the Cricut", "Soft Tech/Steamers": "getting creases out of hanging fabric and garments without an iron", "Virtual Reality/VR Accessories": "tracking hands, bodies and objects, and controllers for games and VR projects"};
const goodFor = k => k.g || GOOD_NAME[k.n] || GOOD_TYPE[k.c+'/'+k.t] || '';
// The eight colours of the console's Home screen. A thing's shelf lights in its category's colour on the console,
// so the same colour marks it here: on its card, on its page and on the category tiles.
const CAT_COLOR = {'Photo & Video':'#007bc0','Audio':'#009647','Lighting':'#fdb515','Computing':'#ec4096','Virtual Reality':'#ef3a47','Soft Tech':'#8c52e6','Shop & Tools':'#f56e14','Cables & More':'#008f91'};   // the same eight the console uses (v5.50): each category its own colour
const CAT_INK = {'Soft Tech':'#fff'};          // text on the colour: black, except on purple
const CAT_ORDER = ['Photo & Video','Audio','Lighting','Computing','Virtual Reality','Soft Tech','Shop & Tools','Cables & More'];
const CAT_SHORT = {'Photo & Video':'Photo and video','Virtual Reality':'VR','Shop & Tools':'Tools','Cables & More':'Cables','Soft Tech':'Soft tech'};
const catColor = c => CAT_COLOR[c] || '#e0e0e0';
const catStyle = c => '--cat:'+catColor(c)+';--cat-ink:'+(CAT_INK[c]||'#000');
const COLLECTION_ID = {'Audio':'81406189450004436','Computing':'81406189430004436','Virtual Reality':'81406189440004436','Lighting':'81406189420004436','Cables & More':'81406189380004436','Photo & Video':'81406189410004436','Soft Tech':'81406189370004436','Shop & Tools':'81406189360004436'};
const collectionUrl = c => 'https://cmu.primo.exlibrisgroup.com/discovery/collectionDiscovery?collectionId='+COLLECTION_ID[c]+'&lang=en&vid=01CMU_INST%3A01CMU';
const localDateTime = date => {
  const pad = n => String(n).padStart(2,'0');
  return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())+'T'+pad(date.getHours())+':'+pad(date.getMinutes());
};
const calendarStamp = date => date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
// one line of a calendar file: commas, semicolons and line breaks escaped, long lines folded at 73 letters (the .ics rules)
const icsLine = (name,value) => { const text=name+':'+String(value).replace(/\\/g,'\\\\').replace(/([,;])/g,'\\$1').replace(/\r?\n/g,'\\n'); const parts=[]; for(let i=0;i<text.length;i+=73)parts.push((i?' ':'')+text.slice(i,i+73)); return parts.join('\r\n'); };
const mailBody=t=>encodeURIComponent(t.replace(/\r?\n/g,'\r\n'));   // CRLF line breaks: some mail apps squash plain ones
function calendarFile(k,due){
  const end=new Date(due.getTime()+30*60*1000), title='Return '+k.n+' to IDeATe Lending';
  const alarm=(when,words)=>['BEGIN:VALARM','ACTION:DISPLAY',icsLine('DESCRIPTION',words),'TRIGGER:'+when,'END:VALARM'];
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Room Locator//IDeATe Lending return reminder//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
    'UID:'+calendarStamp(new Date())+'-'+(k.h||'item')+'@olivedevs.github.io','DTSTAMP:'+calendarStamp(new Date()),'DTSTART:'+calendarStamp(due),'DTEND:'+calendarStamp(end),
    icsLine('SUMMARY',title),icsLine('LOCATION','IDeATe Lending, Hunt Library A29, Carnegie Mellon University'),
    icsLine('DESCRIPTION',(k.list?'Everything to bring back: '+k.list+'.\n':'')+'Return the borrowed item by the date and time confirmed at checkout. Hand it to staff in Hunt Library A29.\nLoans cannot be renewed. For illness or an emergency, email help@ideate.cmu.edu before it is due. Late fees are charged by the day.\nItem guide: '+location.origin+location.pathname+(k.url||'?i='+(k.h||''))),
    ...alarm('-P1D',title+': due tomorrow'),...alarm('-PT2H',title+': due in 2 hours'),'END:VEVENT','END:VCALENDAR'].join('\r\n')+'\r\n';
}
function attachCalendar(k,fromConsole){
  const input=document.getElementById('return-date'),button=document.getElementById('calendar-button'),ics=document.getElementById('ics-button'),estimate=document.getElementById('estimate-button'),status=document.getElementById('calendar-status');
  input.min=localDateTime(new Date());
  const fillEstimate=()=>{
    const days=Number(POLICY.loanDays)||3,[h,m]=String(POLICY.dueTime||'18:00').split(':').map(Number);
    let due=new Date();
    due.setDate(due.getDate()+days);
    due.setHours(h||0,m||0,0,0);
    const end=semesterEndDate(),capped=end&&due>end&&end>new Date();
    if(capped)due=end;
    input.value=localDateTime(due);
    status.textContent=capped?'Filled in with '+dayWords(end)+', '+(POLICY.cutoffWhy||'the last day to return items this '+(POLICY.semesterName||'semester'))+'. Everything comes back by then. If your checkout email says something else, change it.'
      :'Filled in with the usual loan: '+days+(days===1?' day':' days')+', due at '+timeWords(POLICY.dueTime).replace(/\.$/,'')+'. If your checkout email says something else, change it.';
  };
  const extend=document.getElementById('extend-link');
  const setExtend=()=>{if(!extend)return;const due=new Date(input.value),when=input.value&&!Number.isNaN(due.getTime())?due.toLocaleString([], {weekday:'long',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'}):'[date and time from my checkout email]';
    extend.href='mailto:help@ideate.cmu.edu?subject='+encodeURIComponent('Extension request: '+k.n+(input.value&&!Number.isNaN(due.getTime())?', due '+due.toLocaleDateString([], {weekday:'short',month:'short',day:'numeric'}):''))+'&body='+mailBody('Hi IDeATe Lending,\n\nI have the '+k.n+' checked out, and it is due '+when+'. I won\'t be able to bring it back by then, so I would like to ask for an extension.\n\nReason: \n\nI can return it by: \n\nAndrew ID: \n\nI know loans are not normally renewed, so thank you for considering it. If the answer is no, just let me know and I will bring it back to A29 as soon as I can.\n\nBest,\n[Your name]\n')};
  input.addEventListener('change',setExtend);
  estimate.addEventListener('click',()=>{fillEstimate();setExtend()});
  fillEstimate();   // every reminder starts on the usual loan; the line under it says to change it if the checkout email differs
  setExtend();
  const dueOrAsk=()=>{
    const due=new Date(input.value);
    if(!input.value||Number.isNaN(due.getTime())||due<=new Date()){
      status.textContent='Enter the future return date and time staff gave you first.';
      input.focus();
      return null;
    }
    return due;
  };
  ics.addEventListener('click',()=>{
    const due=dueOrAsk(); if(!due)return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([calendarFile(k,due)],{type:'text/calendar;charset=utf-8'}));
    link.download='Return '+k.n.replace(/[^A-Za-z0-9 ._-]+/g,' ').replace(/\s+/g,' ').replace(/[ .]+$/,'').trim().slice(0,60)+'.ics';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    status.textContent='A calendar file was made. Open it and choose Add: your calendar will alert you the day before and 2 hours before it is due.';calendarPup(status);
  });
  button.addEventListener('click',()=>{
    const due=dueOrAsk(); if(!due)return;
    // a Google Calendar link cannot set its own alerts, so the event covers the 2 hours before the deadline:
    // the person's usual Google alert then goes off before that window, and the block sits in their day
    const start=new Date(Math.min(Date.now(),due.getTime()-1000));
    start.setTime(Math.max(start.getTime(),due.getTime()-2*60*60*1000));
    const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'America/New_York';
    const by=due.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
    const params=new URLSearchParams({action:'TEMPLATE',text:'Return '+k.n+' to IDeATe Lending by '+by,dates:calendarStamp(start)+'/'+calendarStamp(due),stz:zone,etz:zone,details:(k.list?'Everything to bring back: '+k.list+'.\n\n':'')+'Due back at '+by+' on '+due.toLocaleDateString([], {weekday:'long',month:'long',day:'numeric'})+'. This event covers the last 2 hours before the deadline. Hand the item to staff in Hunt Library A29.\n\nLoans cannot be renewed. For illness or an emergency, email help@ideate.cmu.edu before it is due. Late fees are charged by the day.\n\nFor a warning the day before, choose Add notification and set 1 day before you save.\n\nItem guide: '+location.origin+location.pathname+(k.url||'?i='+(k.h||'')),location:'IDeATe Lending, Hunt Library A29, Carnegie Mellon University'});
    status.textContent='Google Calendar opened with the last 2 hours before the deadline blocked out. It uses your own alert setting, so add a 1 day notification there if you want one, then save.';calendarPup(status);
    // render?action=TEMPLATE is the link Google keeps working on phones (it hands off to the Calendar app when there is one);
    // the older /r/eventedit page shows an error or an app ad on many phones. A real link click is also what phone browsers let open a tab.
    params.set('ctz',zone);
    const go=document.createElement('a');go.href='https://calendar.google.com/calendar/render?'+params.toString();go.target='_blank';go.rel='noopener noreferrer';
    document.body.appendChild(go);go.click();go.remove();
  });
}

// These are preparation prompts, not claims about what is included in a loan.
const GUIDE = {
  'Audio/Field Recorders': {need:['A compatible memory card with free space','Fresh batteries or the correct power supply','Headphones to check the recording','An external microphone and XLR cable if using XLR inputs'],start:['Insert the card and confirm the recorder sees it.','Select the input and recording format, then set levels while listening on headphones.','Record a short test and play it back before the real take.']},
  'Audio/Microphones': {need:['A recorder, camera, mixer, or audio interface with a matching input','The matching cable or wireless receiver','A stand, clip, or mount if needed','Headphones for a test recording'],start:['Check the connector and power requirements on the exact microphone.','Mount it securely, connect it, and set input gain on the receiving device.','Record and listen to a short test before starting.']},
  'Audio/Interfaces': {need:['A computer with recording software','The correct USB or other host cable','A microphone or instrument with its matching cable','Headphones or monitors'],start:['Connect the interface and select it in your recording software.','Plug in your source and set input type and gain.','Listen through headphones and make a test recording.']},
  'Audio/Mixers': {need:['Audio sources and cables that match the input jacks','Speakers or a recorder and output cables','Headphones for monitoring','The correct power supply'],start:['Turn levels down before connecting and powering equipment.','Route each input to the intended output.','Raise levels gradually and check for clipping.']},
  'Audio/Speakers': {need:['A power outlet or charged battery, depending on the model','An audio source and matching cable, or Bluetooth if supported','A stand if the speaker needs elevation'],start:['Place the speaker securely and start with its volume low.','Connect the source and raise levels gradually.','Check for distortion before use.']},
  'Audio/Headphones': {need:['A source with a headphone output','A 3.5 mm or 1/4 inch adapter if the plugs differ'],start:['Connect to the headphone output.','Start at a low volume and raise it gradually.']},
  'Audio/Instruments': {need:['The correct power source or charged battery','Headphones, speaker, or audio interface if you need to hear or record it','Any required audio or MIDI cables'],start:['Check power and output connections on the exact model.','Start at a low volume.','Try a short sound check before recording or performing.']},
  'Audio/MIDI Controllers': {need:['A computer or compatible host','A compatible USB or MIDI cable','Music software or another instrument to receive MIDI'],start:['Connect the controller and select it as a MIDI input in your software.','Choose an instrument or mapping and test a few controls.']},
  'Audio/Cassette Players': {need:['A cassette tape you are allowed to play','Batteries or the correct power adapter for the exact player','Headphones or a matching audio cable if needed'],start:['Check the tape and power source, then insert the cassette gently.','Start at low volume and test play, stop, and rewind.']},
  'Audio/Other': {need:['A compatible memory card with free space','Fresh batteries or the correct power supply','Headphones to check the recording','A microphone and XLR cable if using an external input'],start:['Insert the card and check that the recorder recognizes it.','Set the input and recording format.','Record and play back a short test.']},
  'Audio/Sound Blankets': {need:['A stand, rail, or approved mounting point','Clips or ties appropriate to the blanket and support'],start:['Hang the blanket so it cannot fall onto equipment or block ventilation.','Record a short test and adjust its position to reduce reflections.']},
  'Photo & Video/DSLR Cameras': {need:['A charged battery and compatible memory card','A compatible lens','A card reader or transfer cable','A tripod and microphone if your project needs them'],start:['Mount the lens and check the battery and card.','Set photo or video mode, focus, and exposure.','Capture and review a short test.']},
  'Photo & Video/Mirrorless Cameras': {need:['A charged battery and compatible memory card','A lens with the correct mount','A card reader or transfer cable','A tripod and microphone if your project needs them'],start:['Mount the lens and confirm the card and battery.','Set recording format, focus, and exposure.','Capture and review a short test.']},
  'Photo & Video/Camcorders': {need:['A charged battery or appropriate power adapter','A compatible memory card','A tripod, microphone, or cable if your project needs one'],start:['Check the card, battery, and recording format.','Frame and focus your shot.','Record and play back a short test.']},
  'Photo & Video/360 Cameras': {need:['A charged battery and compatible memory card','A phone or computer with compatible transfer or editing software','A mount or tripod if needed'],start:['Check the card and battery.','Keep the camera level and objects away from the stitch line.','Record and review a short test.']},
  'Photo & Video/Lenses': {need:['A camera with the same lens mount, or an appropriate adapter','A camera body cap and lens caps for transport','A tripod if the lens is heavy or exposure is long'],start:['Confirm the lens mount before attaching it.','Align the mounting marks and turn gently until locked.','Check autofocus, aperture, and image quality on your camera.']},
  'Photo & Video/Gimbals': {need:['A compatible camera or phone','Charged gimbal and camera batteries','The mounting plate or phone clamp for this model'],start:['Mount and balance the device before powering the gimbal.','Calibrate if the model requires it.','Walk a short test shot and review the footage.']},
  'Photo & Video/Tripods': {need:['A camera or phone with a compatible mount','The tripod quick-release plate, if this model uses one'],start:['Open the legs fully on level ground.','Secure the camera or phone and lock all adjustments.','Check stability before letting go.']},
  'Lighting/Projectors': {need:['A power outlet and correct power cable','A source device and matching video cable or adapter','A projection surface or screen','Speakers if sound is needed and the projector has none'],start:['Place the projector with clear ventilation.','Connect power and source, select the input, then focus and adjust the image.','Test image and sound before your presentation.']},
  'Lighting/Lights': {need:['Correct power supply or charged batteries','A stable stand or mounting point','A diffuser or modifier if the setup calls for one'],start:['Mount the light securely and keep ventilation clear.','Power on at low brightness.','Adjust angle, brightness, and color temperature for a test image.']},
  'Lighting/Light Sticks': {need:['Charged battery or correct power supply','A mount or stand if hands-free use is needed'],start:['Check battery and mounting.','Set brightness and color, then photograph or film a test.']},
  'Lighting/DMX Lighting Control': {need:['DMX-compatible fixtures and matching DMX cables','Power for the controller and fixtures','A fixture address and channel plan'],start:['Read the controller and fixture manuals for their DMX modes.','Connect the DMX chain and assign addresses.','Test one channel at a time before a show.']},
  'Computing/Laptops': {need:['The correct charger','Any required account credentials and software','Adapters for external displays or peripherals'],start:['Power on and check battery and Wi-Fi.','Connect needed peripherals and test the software before your session.']},
  'Computing/Monitors': {need:['A power cable','A device and compatible display cable or adapter'],start:['Connect power and video.','Select the correct input on the monitor.','Set resolution and layout on the computer.']},
  'Computing/Speakers': {need:['A power outlet or charged battery, depending on the model','A computer with a matching audio connection or Bluetooth if supported'],start:['Connect with the volume low.','Select the correct sound output on the computer and test playback.']},
  'Computing/Webcams': {need:['A computer with a compatible USB port','A video call or recording app','A mount or tripod if needed'],start:['Connect the webcam and allow camera permissions.','Select it in the app and check framing, light, and sound.']},
  'Soft Tech/Sewing Machines': {need:['Thread, a compatible bobbin, and a suitable needle','Fabric scraps for a test seam','The correct presser foot and power cord'],start:['Read the threading diagram for this exact model.','Wind and install the bobbin, then thread the top path.','Test the stitch and tension on scrap fabric.']},
  'Soft Tech/Cricut Machines': {need:['A computer or phone with Cricut Design Space','A compatible cutting mat or approved smart material','The correct blade or tool housing','Material for a test cut'],start:['Connect and set up the machine in Design Space.','Choose the matching material and tool.','Make a small test cut before a full project.']},
  'Soft Tech/Irons': {need:['A safe ironing surface','Fabric care information','Water if using steam and the model supports it'],start:['Set heat for the fabric and allow the iron to warm up.','Test on an inconspicuous area.','Unplug and let it cool before returning.']},
  'Soft Tech/Steamers': {need:['Water if required by the model','A hanger or safe work surface','A power outlet'],start:['Fill only as directed by the manufacturer.','Allow it to heat, then test on a hidden fabric area.','Let it cool before emptying or packing.']},
  'Virtual Reality/VR Headsets': {need:['Charged headset and controllers or the required power supply','A clear play area','A compatible computer, sensors, and cables if this headset requires them','An account or software setup if the model requires it'],start:['Confirm all headset and controller components at checkout.','Set up the play boundary and adjust fit.','Run the model’s setup process before starting an app.']},
  'Shop & Tools/Drills': {need:['Charged compatible battery or power cable','The right drill bit and workpiece clamp','Eye protection'],start:['Secure the workpiece and fit the bit firmly.','Choose the direction and speed or clutch setting.','Test on scrap material first.']},
  'Shop & Tools/Impact Drivers': {need:['Charged compatible battery','Impact-rated bit and correct fasteners','Eye protection'],start:['Secure the workpiece and fit the correct bit.','Start slowly and stop when the fastener is seated.']},
  'Shop & Tools/Rotary Tools': {need:['A compatible accessory for the material and task','Eye protection and a secured workpiece','The correct battery or power supply'],start:['Install the accessory while power is off.','Select the speed recommended for the accessory and material.','Test on scrap first.']},
  'Shop & Tools/Glue Guns': {need:['Compatible glue sticks','A heat-safe surface and power outlet'],start:['Insert the correct glue stick and let the tool warm up.','Test on scrap material and avoid touching the hot tip.','Unplug and let it cool before packing.']},
  'Shop & Tools/Heat Guns': {need:['A heat-safe work area and surface','Power outlet','Eye protection and ventilation appropriate to the material'],start:['Keep the nozzle moving and away from flammable materials.','Test the heat setting on scrap.','Let the tool cool fully before packing.']}
  ,'Cables & More/Laser Pointers': {need:['Working batteries for the exact pointer','A clear presentation surface'],start:['Check the battery and test the pointer briefly.','Keep the beam away from eyes, people, vehicles, and reflective surfaces.']}
  ,'Cables & More/Wagons': {need:['A load within the wagon’s printed rating','A clear route and a place to store it safely'],start:['Open and lock the frame and wheels.','Place heavy items low and test the handle before moving.']}
  ,'Lighting/Augmented Reality Systems': {need:['The exact headset, display, or tracking components listed for this kit','A compatible computer or phone and required software','Power, cables, and enough clear space'],start:['Confirm the exact kit contents and device compatibility at checkout.','Follow the maker setup for that model and run a short tracking test.']}
  ,'Virtual Reality/Other': {need:['A compatible computer and the kit’s headset, controllers, sensors, and cables','Power outlets and a clear play area','The software needed for the exact VIVE version'],start:['Confirm every kit component at checkout.','Install the model-specific software and set up tracking.','Test a short session inside a clear boundary.']}
};
const SIMPLE_CABLE = /Cables|Adapters|Power Strips|Extension Cords|Power Supplies|SD Cards|SD Card Readers|Batteries/;
const NAME_RULES = [
  [/SD Card|microSD|Memory Stick/i,{need:['A device that accepts this card type and capacity','A compatible card reader for transferring files'],start:['Check the card format and capacity supported by your device.','Back up existing files before formatting or recording.','Eject the card in software before removing it.']}],
  [/Battery Charger|Rechargeable AA Batteries|Canon BP-727|E6N AC Adapter/i,{need:['The exact battery or device this accessory supports','A compatible power outlet or power cable'],start:['Match the battery chemistry, voltage, and connector to the label.','Connect it as directed and confirm the charge or power indicator.']}],
  [/Power Strip|Extension Cord/i,{need:['A grounded outlet that matches the plug','Devices within the cord or strip’s printed current rating'],start:['Inspect the cord and check its rating before use.','Keep the cable out of walkways and do not daisy-chain power strips.']}],
  [/USB.*(Hub|Dongle)|7-in-1 USB-C Dongle|Card Reader/i,{need:['A computer or tablet with the matching USB port','The card or peripherals you plan to connect','External power if the hub or attached devices require it'],start:['Connect the hub or reader to a compatible port.','Insert one device or card and confirm the computer recognizes it.','Eject storage devices before unplugging.']}],
  [/Boompole/i,{need:['A microphone with compatible mount or shock mount','An XLR cable long enough to run along the pole','A recorder or mixer and headphones'],start:['Secure the microphone and cable to prevent handling noise.','Keep the pole clear of lights and people.','Monitor a short test recording.']}],
  [/DPA Clip|Microphone Clip|Pop Filter/i,{need:['A microphone or instrument with a compatible clip or mount','A stand or boom if the accessory needs one'],start:['Confirm the clip fits without forcing it.','Position it securely and test for vibration or unwanted noise.']}],
  [/Headphone Amp/i,{need:['A power source for the amplifier','An audio source and matching input cable','Headphones with compatible plugs'],start:['Connect the source and headphones with levels down.','Power on and raise the listening level gradually.']}],
  [/Sustain Pedal/i,{need:['A keyboard with a sustain-pedal jack','The correct polarity setting, if the keyboard offers one'],start:['Connect the pedal before turning on the keyboard.','Play a note and verify the pedal sustains and releases it.']}],
  [/Microphone Stand|Mic Stand|Speaker Stand|Light Stand|Backdrop Support|Projection Screen/i,{need:['The device or screen this stand supports','Matching mount or clamp','A level floor and enough clear space'],start:['Spread or lock the base fully.','Secure the mounted item and manage cable strain.','Check stability before leaving it unattended.']}],
  [/Reflector|Diffuser|Lighting Gel|Gel Filters/i,{need:['A light source or scene to shape','A stand, clamp, or person to hold the accessory','A modifier rated for the light’s heat if used near a lamp'],start:['Secure the accessory outside the hot parts of the light.','Make a test photo or video and adjust the angle or color.']}],
  [/Camera Bracket|Magic Arm|Mini Clamp Arm|Tripod Phone Mount|Phone Mount|Tripod Mount|Mount Adapter/i,{need:['The camera, phone, lens, or support this part is made for','Compatible screw thread or lens mount','A load within the accessory’s rating'],start:['Check the thread or mount before attaching.','Tighten gently and support the device while testing the connection.']}],
  [/Cricut.*(Blade|Housing|Mat|Pen|Scraper|Tool)|Cricut Deep Housing|Cricut Fine Housing/i,{need:['A Cricut machine compatible with this accessory','Material and Design Space settings that match the tool'],start:['Confirm machine and tool compatibility.','Install the accessory as directed, then run a small test.']}],
  [/Sewing.*Foot|Buttonhole Foot|Blind Stitch Foot|Bobbin Set|Zipper Foot|Walking Foot|Hemmer Foot|Overedge Foot|Embroidery Foot/i,{need:['A sewing machine that accepts this foot or bobbin','Thread, needle, and scrap fabric for a test'],start:['Confirm the attachment system or bobbin size for your machine.','Attach it with the needle raised and power off.','Sew a short test on scrap fabric.']}],
  [/Seam Ripper|Pinking Shears|Crochet Hook|Thimble/i,{need:['Fabric, thread, or yarn for your project','A safe place to store sharp points or blades'],start:['Choose the tool size for the material.','Try it on a small sample before working on the finished piece.']}],
  [/Xbox Control|Vive Tracker|Leap Controller|Kinect2|Intel RealSense/i,{need:['A compatible computer, console, or VR system','Required cable, receiver, or batteries','Software or drivers for the exact model'],start:['Confirm compatibility before borrowing.','Connect or pair the device and check that the software detects it.','Test tracking or controls in a small demo.']}],
  [/Digital Caliper|Measuring Tape|Level and Ruler/i,{need:['The object or space you need to measure','A known reference measurement if precision matters'],start:['Check the units and zero point.','Measure twice and record the value with units.']}],
  [/Pliers|Wrench|Hammer|Screwdriver|Socket Set/i,{need:['A fastener or workpiece that matches the tool size','Eye protection when striking, cutting, or applying force'],start:['Choose the correct size or jaw position.','Secure the workpiece and apply force gradually.']}],
  [/USB DVD|USB BluRay|DVD Player/i,{need:['A compatible computer or display','The disc you want to use','A USB, HDMI, or power cable as required by the exact model'],start:['Connect the player or drive and insert the disc.','Open compatible playback software or select the display input.','Test playback before your presentation.']}],
  [/Keyboard USB|MOUSE|Web Cam/i,{need:['A computer with a matching USB port or wireless receiver','Batteries if this specific device is wireless'],start:['Connect or pair the device.','Confirm the computer detects it and test the controls.']}],
  [/iPad Mini|iPad Pro/i,{need:['A charged tablet and matching charger','Apps or files needed for your project','A compatible stylus or adapter if your workflow requires one'],start:['Check charge and available storage.','Open the needed app and test any accessories.','Remove your personal files and sign out of personal accounts before return.']}],
  [/Light Stick|Tube Light/i,{need:['A charged battery or correct charger','A secure mount or stand if hands-free use is needed'],start:['Check the charge and mounting.','Set brightness and color, then make a test image.']}]
];
const OVERRIDE = {
  'Bench Power Supply':{need:['A power outlet','Test leads rated for the intended voltage and current','A load or circuit with known voltage and current limits'],start:['With the output off, set the voltage and current limit for your circuit.','Check polarity and lead connections before enabling the output.','Watch the displayed current during a short test.']},
  'SteamWave Handheld Steamer':{need:['Water if required by the label','A hanger or safe work surface','A power outlet'],start:['Confirm the exact model and fill only as directed.','Test on a hidden fabric area.','Allow it to cool before packing.']},
  'TM-70T Combo Tuner Metronome':{need:['Two AAA batteries','An instrument or sound source','An instrument cable or contact mic if using its input instead of the built-in mic'],start:['Set the reference pitch and choose tuner or metronome mode.','Play one note or set a tempo and check the display.']},
  'Intuos Pro Pad PTH660':{need:['A computer and compatible USB cable or Bluetooth','The Wacom Pro Pen','Current Wacom driver and a drawing app'],start:['Connect the tablet and install the driver.','Open Wacom settings to map the tablet and pen.','Make a few test strokes in your app.']},
  'Zoom H1 Audio Recorder':{need:['A compatible microSD card and one AA battery','Headphones to review the recording'],start:['Insert the card and battery.','Set recording level, then record and play back a short test.']},
  'Zoom H1n Audio Recorder':{need:['A compatible microSD or microSDHC card','Two AAA batteries or the correct USB power source','Headphones to review the recording']},
  'Behringer S16 Digital Stage Box':{need:['A compatible digital mixer or AES50 host','Shielded CAT5e cable appropriate for AES50','XLR cables for microphones and outputs','Power outlet'],start:['Confirm AES50 compatibility and cabling before connection.','Connect the stage box and mixer with levels down.','Verify channel routing and test one input and output.']},
  'DEEPMIND 12 MIDI Controller':{need:['Power outlet and correct power cord','Headphones or an audio cable to a mixer or interface','MIDI or USB connection only if controlling or syncing other gear'],start:['Connect audio before raising levels.','Select a sound and play a short test.','Use MIDI setup only if the project needs it.']},
  'Acer Mixed Reality Headset and Controllers':{need:['A compatible Windows PC and required headset cables','Controller batteries','A clear play area'],start:['Check current Windows Mixed Reality support for your PC before borrowing.','Connect the headset and pair controllers.','Set a play boundary.']},
  'Lenovo Explorer':{need:['A compatible Windows PC and required headset cables','Controller batteries','A clear play area'],start:['Check current Windows Mixed Reality support for your PC before borrowing.','Connect the headset and pair controllers.','Set a play boundary.']},
  'Odyssey':{need:['A compatible Windows PC and required headset cables','Controller batteries','A clear play area'],start:['Confirm the exact Odyssey model and current Windows Mixed Reality support at the desk.','Connect the headset and pair controllers.','Set a play boundary.']},
  'Oculus Quest 2':{need:['A charged headset and two controllers','A clear play area and Wi-Fi','A Meta account for setup or app access'],start:['Adjust fit and lens spacing.','Pair controllers and draw a play boundary.','Try a short session and take breaks as needed.']},
  'Oculus Quest II - Reserve':{need:['A charged headset and two controllers','A clear play area and Wi-Fi','A Meta account for setup or app access']},
  'Stage Pin (Male) to NEMA 5-15 (Female) Electrical Adaptor':{need:['A qualified person to confirm connector, voltage, current, and grounding compatibility'],start:['Do not connect it based on plug shape alone.','Ask IDeATe staff to verify the intended equipment and venue power.']}
};
function guideFor(k){
  const exact=OVERRIDE[k.n]||{}; const base=GUIDE[k.c+'/'+k.t]||{};
  if(k.need?.length&&k.start?.length)return {need:k.need,start:k.start};
  if(Object.keys(base).length||Object.keys(exact).length)return {...base,...exact};
  const named=NAME_RULES.find(([pattern])=>pattern.test(k.n));
  if(named)return named[1];
  if(SIMPLE_CABLE.test(k.t)||/Cable|Adapter|Battery|Card|Hub|Dongle/.test(k.n))return {need:['Devices with matching connectors and signal standards','Any other cable or adapter needed to complete the connection'],start:['Check the connector shape and the signal each device sends or accepts.','Connect with devices powered down when appropriate, then test the full path.']};
  if(/Accessories|Peripherals|Stands|Tripods|Sewing|Tools|Lenses/.test(k.t))return {need:['The main device or project this accessory is used with','Matching mount, connector, size, or material as applicable'],start:['Confirm compatibility with the exact device or material.','Fit it gently and test the setup before use.']};
  return {need:['The item’s power source or required host device','Compatible cables, mounts, media, or supplies for your project'],start:['Confirm the exact model and included parts at checkout.','Read the maker instructions if available and make a small test before your main project.']};
}
const listItems = items => '<ul>'+items.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';
function external(label,url){return '<a class="source-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>'}
// the library catalog's own picture of the item comes first; a general stand-in photo is the fallback
// the item's own record in CMU's library catalog, where each copy shows whether it is in or checked out. Items the
// catalog does not list have none, and their page says to ask at the desk instead.
function catalogUrl(k){const own=PHOTO.lending?.[k.n]?.page||'';if(/docid=alma\d+/.test(own))return own;const id=PHOTO.records?.[k.n];return id?'https://cmu.primo.exlibrisgroup.com/discovery/fulldisplay?docid=alma'+id+'&vid=01CMU_INST:01CMU':''}
const catalogId=k=>(catalogUrl(k).match(/docid=alma(\d+)/)||[])[1]||'';
const liveAvail=()=>typeof RLAvail==='object'&&RLAvail.on;   // avail.js: live counts from the library catalog
const availHtml=k=>{if(liveAvail())return '';const u=catalogUrl(k);return u?' <a class="avail-link" href="'+esc(u)+'" target="_blank" rel="noopener">See if it\u2019s in right now \u2197</a> The library catalog lists every copy and whether it\u2019s checked out.':' The library catalog doesn\u2019t list this one, so ask at the desk whether it\u2019s in.'};
function photoFor(k){if(k.p&&k.p.none)return null;if(k.p)return k.p.own?{...k.p,kind:'lending',source:'staff'}:k.p;const own=PHOTO.lending?.[k.n];return own?{...own,kind:'lending'}:PHOTO.images?.[PHOTO.items?.[k.n]]}
// a small picture for the list. Only Wikimedia thumbnails, which come in a 120-pixel size; each loads when it scrolls into view
function thumbHtml(k){
  const photo=photoFor(k), small=!photo?'':photo.thumb||(photo.kind==='lending'?photo.url:/\/\d+px-/.test(photo.url)?photo.url.replace(/\/\d+px-/,'/330px-'):/Special:FilePath\/.*[?&]width=\d+/.test(photo.url)?photo.url.replace(/width=\d+/,'width=330'):'');
  return small?'<img class="card-thumb" src="'+esc(small)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add(\'card-photo-none\');this.remove()">':'<span class="card-thumb card-thumb-none" aria-hidden="true"></span>';
}
function photoHtml(k){
  const photo=photoFor(k);
  if (!photo) {
    const reference = PHOTO.references?.[k.n];
    const hasReference = reference && /^https:\/\//.test(reference.url);
    const caption = hasReference
      ? '<strong>Photo reference</strong><span>' + (reference.kind === 'model' ? 'The manufacturer shows this model.' : 'Use this example to identify the type. Confirm the exact model at the desk.') + '</span>' + external(reference.label, reference.url)
      : '<strong>No photo yet</strong><span>Ask at the desk to see the exact item.</span>';
    return '<figure class="item-photo no-photo"><div class="no-photo-tile" aria-hidden="true"><span>' + esc(k.t) + '</span></div><figcaption>' + caption + '</figcaption></figure>';
  }
  if (photo.kind === 'lending') {
    if (photo.source === 'staff') return '<figure class="item-photo item-photo-own"><img src="' + esc(photo.url) + '" alt="' + esc('Photo of ' + k.n + ' taken at IDeATe Lending') + '" style="width:' + Math.round(photo.w*Math.min(2,300/photo.h,480/photo.w)) + 'px" loading="eager"><figcaption><strong>Photo taken at Lending</strong><span>This is the item on the shelf.</span><small>Photo: ' + esc(photo.artist || 'IDeATe Lending staff') + '</small></figcaption></figure>';
    const archive = photo.source === 'image-library';
    const title = archive ? 'From the Lending image library' : 'From the Lending catalog';
    const detail = archive ? 'Compare the photo against the unit at the desk.' : 'The library’s own picture of this item.';
    const linkLabel = archive ? 'Look it up in the library catalog' : 'Catalog record';
    // the image library has no page of its own for a picture (its link was just the picture again), so point to the catalog search
    const linkUrl = archive ? 'https://cmu.primo.exlibrisgroup.com/discovery/search?query=any,contains,' + encodeURIComponent(k.n) + '&vid=01CMU_INST:01CMU' : photo.page;
    const width = Math.round(photo.w*Math.min(2,300/photo.h,480/photo.w));
    return '<figure class="item-photo item-photo-own"><img src="' + esc(photo.url) + '" alt="' + esc('Photo of ' + k.n + ' from IDeATe Lending') + '" style="width:' + width + 'px" loading="eager" referrerpolicy="no-referrer" onerror="const f=this.closest(\'figure\');if(f)f.classList.add(\'photo-unavailable\');this.remove()"><figcaption><strong>' + title + '</strong><span>' + detail + '</span><small>Source: IDeATe Lending, Carnegie Mellon University Libraries · <a href="' + esc(linkUrl) + '" target="_blank" rel="noopener noreferrer">' + linkLabel + ' ↗</a></small></figcaption></figure>';
  }
  const exact=!!k.p||PHOTO.exact?.includes(k.n),illustration=photo.kind==='illustration',alt=illustration?'Illustration of '+k.t:exact?'Photo showing '+k.n:'Representative photo for '+categoryName(k.c)+' / '+k.t;
  const license=photo.license||'',parts=license.match(/^CC (BY-SA|BY) (\d\.\d)$/),licenseUrl=parts?'https://creativecommons.org/licenses/'+parts[1].toLowerCase()+'/'+parts[2]+'/':license==='CC0'?'https://creativecommons.org/publicdomain/zero/1.0/':'';
  const credit=illustration?'Original site illustration':'Photo: '+esc(photo.artist||'Wikimedia Commons contributor')+(photo.page&&photo.page!=='#'?' · <a href="'+esc(photo.page)+'" target="_blank" rel="noopener noreferrer">Source ↗</a>':'')+(licenseUrl?' · <a href="'+licenseUrl+'" target="_blank" rel="noopener noreferrer">'+esc(license)+' ↗</a>':license?' · '+esc(license):'');
  return '<figure class="item-photo"><img src="'+esc(photo.url)+'" alt="'+esc(alt)+'" loading="eager" referrerpolicy="no-referrer" onerror="if(!this.dataset.retry){this.dataset.retry=1;const u=this.src;setTimeout(()=>{this.src=u},2500)}else{const f=this.closest(\'figure\');if(f)f.classList.add(\'photo-unavailable\');this.remove()}"><figcaption><strong>'+(illustration?'Illustration':exact?'Model photo':'Representative photo')+'</strong><span>'+(exact?'Check the loaned unit for the exact version.':'The loaned item may look different.')+'</span><small>'+credit+'</small></figcaption></figure>';
}
const MAKER_SUPPORT=[['Canon','Canon','https://www.usa.canon.com/support'],['Sony','Sony','https://www.sony.com/electronics/support'],
['Cricut','Cricut','https://help.cricut.com/hc/en-us'],['Zoom','Zoom','https://zoomcorp.com/en/us/support/'],
['Panasonic','Panasonic','https://help.na.panasonic.com/'],['Oculus|Meta Quest','Meta','https://www.meta.com/help/quest/'],
['AKAI','Akai Professional','https://www.akaipro.com/support'],['Epson','Epson','https://epson.com/Support/sl/s'],
['DeWalt','DeWalt','https://www.dewalt.com/en-us/support'],['Vive|HTC','HTC Vive','https://www.vive.com/us/support/'],
['Shure','Shure','https://www.shure.com/en-US/support'],['Singer','Singer','https://www.singer.com/support'],
['Sennheiser','Sennheiser','https://www.sennheiser.com/en-us/support'],['Tascam','Tascam','https://www.tascam.eu/en/downloads'],
['M-Audio','M-Audio','https://m-audio.com/support'],['Beyerdynamic','beyerdynamic','https://north-america.beyerdynamic.com/downloads'],
['Korg','Korg','https://www.korg.com/us/support/'],['Alesis','Alesis','https://www.alesis.com/support'],
['Bose','Bose','https://www.bose.com/support'],['Apple','Apple','https://support.apple.com/en-us/docs'],
['Logitech','Logitech','https://support.logi.com/'],['Optoma','Optoma','https://support.optomausa.com/hc/en-us'],
['DJI','DJI','https://www.dji.com/support'],['Brother','Brother','https://www.brother-usa.com/support'],
['Manfrotto','Manfrotto','https://www.manfrotto.com/'],['Rode|R\u00f8de','RODE','https://help.rode.com/hc/en-us'],
['Novation','Novation','https://downloads.novationmusic.com/novation'],['Focusrite','Focusrite','https://support.focusrite.com/'],
['Elgato|Stream Deck','Elgato','https://help.elgato.com/']];
function makerSupport(name){for(const [pat,label,url] of MAKER_SUPPORT){if(new RegExp('\\b('+pat+')\\b','i').test(name))return [label,url]}return null}
function manualHtml(k,manual){
  const choice=MODEL_CHOICES[k.n];
  if(choice)return '<section class="guide-section"><h2>Find your exact manual</h2><p>'+esc(choice.hint)+'</p><label class="field-label" for="model-choice">Model printed on the item</label><select id="model-choice"><option value="">Choose the matching model</option>'+choice.options.map((option,i)=>'<option value="'+i+'">'+esc(option[0])+'</option>').join('')+'</select><div id="model-result" class="model-result" aria-live="polite">If none matches, ask staff for the model number before using a manual.</div></section>';
  if(manual.length)return '<section class="guide-section"><h2>Maker instructions</h2>'+manual.map(r=>external(r[0],r[1])).join('')+'<p class="note">Match the model name on the device before following a guide.</p></section>';
  if(/Cables|Adapters|Extension Cords|Power Strips|Measuring Tapes|Hammers|Hand Tools|Levels|Socket Sets|Screwdrivers|Stands|Tripods|Sewing Accessories|Cricut Accessories|Sound Blankets|Projector Screens/.test(k.t))return '';
  const maker=makerSupport(k.n);
  return '<section class="guide-section"><h2>Find the right manual</h2><p>The inventory name does not identify one verified product model. Read the maker and model number on the item, then look that exact guide up.</p>'+(maker?'<p>'+external('Open '+maker[0]+'\u2019s own support site',maker[1])+'</p>':'')+'<label class="field-label" for="model-number">Maker and model from the label</label><input id="model-number" type="text" placeholder="For example, maker + model number"><a class="source-link" id="manual-search" href="'+esc(search(k.n+' manufacturer manual'))+'" target="_blank" rel="noopener noreferrer">Search for matching manual ↗</a><p class="note">For simple accessories with no electronic controls, the setup steps above may be all you need.</p></section>';
}
// The return reminder. Scanned from the console's QR (address ends in ?i=...) the person is standing in Lending about
// to borrow the thing, so the reminder is the first thing on the page with the normal 3-day due date already filled in.
function reminderHtml(top,name,estimate){
  // one compact row at the top of a page opened from the console; the fuller box in the side column otherwise
  if(top)return '<div class="reminder-top"><label for="return-date">Return reminder for '+esc(String(name).replace(/[\s.\/]+$/,''))+'</label><div class="reminder-row"><input id="return-date" type="datetime-local" aria-describedby="calendar-status"><button id="ics-button" type="button">Add to calendar</button><button id="calendar-button" class="button-secondary" type="button">Google Calendar</button></div><p class="calendar-hint">Add to calendar works with any phone. Google Calendar only works if this browser is signed in to Google.</p>'+(estimate?'<button id="estimate-button" class="link-button" type="button">Use the usual loan</button>':'<button id="estimate-button" type="button" hidden></button>')+'<p id="calendar-status" class="calendar-status" role="status"></p><p class="extend-note">No renewals. Illness or an emergency? <a id="extend-link" href="mailto:help@ideate.cmu.edu">Ask for an extension by email</a> before it is due.</p></div>';
  return '<div class="side-block"><h2>Return reminder</h2><label for="return-date">When it is due, from your checkout email</label><input id="return-date" type="datetime-local" aria-describedby="calendar-status"><button id="estimate-button" class="link-button" type="button">Use the usual loan</button><div class="reminder-buttons"><button id="ics-button" type="button">Add to calendar</button><button id="calendar-button" class="button-secondary" type="button">Google Calendar</button></div><p class="calendar-hint">Add to calendar works with any phone. Google Calendar only works if this browser is signed in to Google.</p><p id="calendar-status" class="calendar-status" role="status"></p><p class="extend-note">No renewals. Illness or an emergency? <a id="extend-link" href="mailto:help@ideate.cmu.edu">Ask for an extension by email</a> before it is due.</p></div>';
}

// The console's QR ends in &w=AUD-3: the unit and shelf the console has for the thing at that moment. The page trusts
// that over its own list, which only catches up with a move after staff send the console's changes to the website.
function consolePlace(){
  const m=/^([A-Za-z0-9]{1,4})-(\d{1,2})$/.exec(new URLSearchParams(location.search).get('w')||'');
  if(!m)return null;
  const unit=(ROOM.units||[]).find(u=>u.code.toUpperCase()===m[1].toUpperCase()), shelf=Number(m[2]);
  if (!unit || (unit.shelves ? shelf < 1 || shelf > unit.shelves : shelf !== 0)) return null;
  return {text:shelf>0&&unit.shelves?unit.name+', shelf '+shelf:'Ask at the desk · '+unit.name,u:unit.code,s:shelf};
}
// a hand-written how-to for the kind of thing this is: what it does, its parts, how to use it, what goes wrong
// ---------- "Light it up on your phone": a small top view of the room with the unit lit, and that unit's shelves with the
// shelf lit, so a student can walk to it without the console. Marks: [{u: unit code, s: shelf (board) number, n: label}]
const DESK_RECTS=[[66.6,105.7,140.8,119],[127.4,119,140.8,150]];          // the front desk, in the same 200 x 150 map units
function boardFor(unit,s){const b=(unit.boards&&unit.boards.length?unit.boards:[...Array(unit.shelves)].map((_,i)=>i+1)).filter(x=>x<=s);return b.length?b[b.length-1]:s}
function miniRoomHtml(marks,colour){
  const lit=new Map(marks.map(m=>[m.u,m]));
  const pos=r=>'left:'+(r[0]/2)+'%;top:'+(r[1]/1.5)+'%;width:'+Math.max(2.5,(r[2]-r[0])/2)+'%;height:'+Math.max(2.5,(r[3]-r[1])/1.5)+'%';
  return '<div class="mini-room" role="img" aria-label="Map of the Lending room with '+esc(marks.map(m=>(ROOM.units.find(u=>u.code===m.u)||{}).name).filter(Boolean).join(', '))+' lit">'+
    (ROOM.desk||DESK_RECTS).map(r=>'<span class="mini-desk" style="'+pos(r)+'"></span>').join('')+'<span class="mini-desk-label"'+(ROOM.desk?' style="left:'+((ROOM.desk[0][0]+ROOM.desk[0][2])/4)+'%;top:'+((ROOM.desk[0][1]+ROOM.desk[0][3])/3)+'%;transform:translate(-50%,-50%)"':'')+'>Desk</span>'+
    ROOM.units.filter(u=>u.rect).map(u=>{const m=lit.get(u.code);return '<span class="mini-unit'+(m?' lit':'')+'" style="'+pos(u.rect)+(m?';--glow:'+(m.c||colour):'')+'">'+(m&&m.chips?'<b>'+m.chips.map(c=>'<i style="background:'+c[1]+';color:'+(c[1]==='#1f5bff'?'#fff':'#000')+'">'+c[0]+'</i>').join('')+'</b>':m&&m.n?'<b>'+esc(m.n)+'</b>':'')+'</span>'}).join('')+'</div>';
}
function shelfStackHtml(unit,shelf,colour){
  const boards=(unit.boards&&unit.boards.length?unit.boards:[...Array(unit.shelves)].map((_,i)=>i+1)).slice().sort((x,y)=>y-x);
  return '<div class="mini-stack" aria-hidden="true">'+boards.map(b=>'<span class="mini-shelf'+(b===shelf?' lit':'')+'"'+(b===shelf?' style="--glow:'+colour+'"':'')+'>'+(b===shelf?'Shelf '+b:'')+'</span>').join('')+'</div>';
}
// Containers on a shelf (containers.json): a drawer cabinet or a row of bins. Which drawer an item is in, in words and as
// a small picture of the cabinet with that drawer lit. Rows count from the top, drawers from the left, as you face it.
const ORD=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'];
function binsFor(k){const unit=(ROOM.units||[]).find(u=>u.code===k.u);return BINS.map(b=>({b,cells:b.cells.map((c,i)=>i).filter(i=>(b.cells[i].items||[]).includes(k.h))})).filter(x=>x.cells.length&&x.b.unit===k.u&&unit&&x.b.shelf===boardFor(unit,k.s))}
const isBin=b=>/\bbins?\b/i.test(b.name);
// "second row from the top: drawers 1, 2 and 3 from the left", grouped by row
function binWords(b,cells){const word=isBin(b)?'bin':'drawer',rows={};cells.forEach(i=>{(rows[Math.floor(i/b.cols)]=rows[Math.floor(i/b.cols)]||[]).push(i%b.cols)});
  const rowName=r=>b.rows===1?'':(r===0?'top row':r===b.rows-1?'bottom row':ORD[r]+' row from the top');
  const and=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
  return Object.entries(rows).map(([r,cs])=>{r=Number(r);const where=b.cols===1?'':cs.length===1?(ORD[cs[0]]||cs[0]+1)+' '+word+' from the left':word+'s '+and(cs.map(c=>c+1))+' from the left';return [rowName(r),where].filter(Boolean).join(', ')}).join('; ')}
function binsHtml(k,c){const hits=binsFor(k);if(!hits.length)return '';
  return hits.map(({b,cells})=>{const lbl=b.cells[cells[0]].label;
    return '<div class="bin-where"><p><strong>In the '+esc(b.name.toLowerCase())+'</strong>'+(b.side?' on the '+esc(b.side)+' of the shelf':'')+': '+esc(binWords(b,cells))+(lbl?'. The label says <strong>'+esc(lbl)+'</strong>.':'.')+'</p>'
      +'<div class="bin-grid" style="--cols:'+b.cols+';--c:'+esc(c)+'" role="img" aria-label="'+esc(b.name)+', '+b.cols+' across and '+b.rows+' down, with this item’s '+(cells.length>1?'spots':'spot')+' lit">'+b.cells.map((x,i)=>'<span'+(cells.includes(i)?' class="on"':'')+'>'+esc(x.label||'')+'</span>').join('')+'</div></div>'}).join('')}
function whereHtml(k,live){
  const code=live?live.u:k.u,unit=(ROOM.units||[]).find(u=>u.code===code);
  if(!unit||!unit.rect||!unit.shelves)return '';
  const shelf=live&&live.s?live.s:boardFor(unit,k.s),c=catColor(k.c);
  return '<div class="where-map"><p><strong>'+esc(unit.name)+', shelf '+shelf+'</strong> lit up on the room map. Shelf 1 is the lowest.</p><div class="where-row">'+miniRoomHtml([{u:unit.code}],c)+shelfStackHtml(unit,shelf,c)+'</div>'+(live?'':binsHtml(k,c))+'<button type="button" class="where-3d-go" data-u="'+esc(unit.code)+'" data-s="'+shelf+'" data-c="'+esc(c)+'">See the shelf in 3D</button><div class="where-3d room3d" hidden></div></div>';
}
// The same 3D room the staff page uses, loaded only when someone asks for it (it is a big download for a phone)
// ---------- Smart project search: a small language model (all-MiniLM-L6-v2, about 23 MB, free) runs in the visitor's
// own browser. meaning.json holds every item and kit already turned into numbers by the same model; the query is turned
// into numbers the same way and the closest items win. Loads only when someone uses "By project or use".
// the words the smart-search model reads for an item: the same text tools/build-meaning.mjs uses, so an item added on the
// staff page can be embedded in the browser and found the same way.
const MEANING_CAT={'Cables & More':'cables','Photo & Video':'photo and video','Shop & Tools':'tools','Soft Tech':'sewing and fabric','Virtual Reality':'virtual reality'};
function meaningText(k){const gs=(HOWTO.items[k.n]||[]).map(id=>HOWTO.guides[id]&&HOWTO.guides[id].what||'').join(' ');
  return [k.n,k.t,MEANING_CAT[k.c]||k.c,k.g?'Good for '+k.g:'',k.d||'',gs].filter(Boolean).join('. ').replace(/\s+/g,' ').slice(0,600)}
const Meaning=(()=>{let st='idle',fe=null,H=[],V=[],KI=[],KV=[],p=null,ip=null,N=null;const cache=new Map();
  const unpack=([b,s])=>{const bin=atob(b),out=new Float32Array(bin.length);for(let i=0;i<bin.length;i++){let v=bin.charCodeAt(i);if(v>127)v-=256;out[i]=v*s}return out};
  // the item numbers alone (no model): enough to find things like a given item
  const index=()=>ip||(ip=fetch('meaning.json?v=1').then(r=>{if(!r.ok)throw Error('meaning.json');return r.json()}).then(m=>{H=Object.keys(m.items);V=H.map(h=>unpack(m.items[h]));KI=Object.keys(m.kits);KV=KI.map(id=>unpack(m.kits[id]));return m}).catch(e=>{ip=null;throw e}));
  async function similar(h){await index();const i=H.indexOf(h);if(i<0)return [];if(!N||N.length!==V.length)N=V.map(v=>Math.sqrt(v.reduce((s,x)=>s+x*x,0))||1);const a=V[i];
    return H.map((g,j)=>{let s=0;const b=V[j];for(let d=0;d<a.length;d++)s+=a[d]*b[d];return [g,j===i?-1:s/(N[i]*N[j])]}).sort((x,y)=>y[1]-x[1])}
  function load(){if(p)return p;st='loading';p=(async()=>{
      const [T,m]=await Promise.all([import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js'),index()]);
      T.env.allowLocalModels=false;
      fe=await T.pipeline('feature-extraction',m.model,{dtype:m.dtype});
      st='ready'})()
    .catch(e=>{st='failed';console.warn('Smart search unavailable',e)});return p}
  async function embed(t){if(cache.has(t))return cache.get(t);const e=(await fe(t,{pooling:'mean',normalize:true})).data;
    const dot=v=>{let s=0;for(let i=0;i<v.length;i++)s+=v[i]*e[i];return s};
    const r={items:new Map(H.map((h,i)=>[h,dot(V[i])])),kits:KI.map((id,i)=>[id,dot(KV[i])]).sort((a,b)=>b[1]-a[1])};cache.set(t,r);return r}
  // items added on the staff page since the index was last built: embed them here in the browser with the same model, so
  // the smart search finds them too (no rebuild needed). Runs once for each new item.
  async function add(entries){let did=false;for(const e of entries){if(H.includes(e.h))continue;const v=(await fe(e.text,{pooling:'mean',normalize:true})).data;H.push(e.h);V.push(Float32Array.from(v));did=true}if(did)cache.clear();return did}
  return {load,embed,add,similar,has:h=>H.includes(h),cached:t=>cache.get(t),get state(){return st}}})();
const loadScript=src=>new Promise((ok,no)=>{const t=document.createElement('script');t.src=src;t.onload=ok;t.onerror=()=>{t.remove();no(Error(src))};document.head.appendChild(t)});
let room3dPromise;
function load3d(){
  room3dPromise ||= (async () => {
    if (!window.THREE) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js');
    if (!THREE.OrbitControls) await loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js');
    if (!window.Room3D) await loadScript('room3d.js?v=spot-1');
  })().catch(error => { room3dPromise = undefined; throw error; });
  return room3dPromise;
}
function attach3d(root){
  root.querySelectorAll('.where-3d-go').forEach(b=>b.addEventListener('click',async()=>{
    const near=b.nextElementSibling,box=near&&near.classList.contains('where-3d')?near:(b.closest('.pdp-where')||b.closest('.where-map')||b.closest('.item-where')||document).querySelector('.where-3d');b.dataset.label=b.dataset.label||b.textContent;if(!box.hidden){box.hidden=true;b.textContent=b.dataset.label;return}
    b.disabled=true;b.textContent='Loading the room...';
    try{await load3d();if(!box.isConnected)return;box.hidden=false;
      if(!box.dataset.ready&&b.dataset.kitShelves!==undefined){const list=b.dataset.kitShelves.split(' ').filter(Boolean).map(x=>{const f=x.split('-');return {unit:f[0],shelf:Number(f[1]),kind:'k'+f[2]}});
        const view=Room3D.init(box,ROOM,(code,shelf)=>K.filter(k=>k.u===code&&k.in&&boardFor((ROOM.units.find(x=>x.code===code)||{}),k.s)===shelf).length,null,{far:0.85,dim:true,colors:Object.fromEntries(KIT_HEX.map((h,i)=>['k'+i,h])),idleTip:'Drag to turn the room. Each piece\'s shelf is lit in its colour.'});
        if(view){view.mark(list);box.dataset.ready='1'}else{box.hidden=true;b.remove();return}}
      if(!box.dataset.ready){const u=b.dataset.u,n=Number(b.dataset.s);
        const view=Room3D.init(box,ROOM,(code,shelf)=>K.filter(k=>k.u===code&&k.in&&boardFor((ROOM.units.find(x=>x.code===code)||{}),k.s)===shelf).length,null,{focus:u,blink:true,dim:true,far:1.3,idleTip:'Drag to turn the room. The flashing shelf is where it lives.'});
        if(view){view.mark([{unit:u,shelf:n,kind:'pick'}]);box.dataset.ready='1'}else{box.hidden=true;b.remove();return}}
      b.textContent=b.closest('.kit-map')?'Show the flat map':'Hide the 3D room'}
    catch(e){b.textContent='The 3D room could not load. Try again';box.hidden=true}
    finally{b.disabled=false}
  }));
}
function howtoFor(k){const m=HOWTO.items[k.n];if(!m)return null;const g=HOWTO.guides[m[0]];return g?{...g,note:m[1]||''}:null}
function howtoHtml(h){
  return '<section class="guide-section"><h2>What it is</h2><p>'+esc(h.what)+'</p>'+(h.note?'<p class="howto-note">'+esc(h.note)+'</p>':'')+'</section>'+
  '<section class="guide-section"><h2>Parts and features</h2><dl class="parts">'+h.parts.map(p=>'<div><dt>'+esc(p[0])+'</dt><dd>'+esc(p[1])+'</dd></div>').join('')+'</dl></section>'+
  '<section class="guide-section"><h2>How to use it</h2><ol>'+h.how.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol></section>'+
  '<section class="guide-section"><h2>Good to know</h2>'+listItems(h.watch)+'</section>';
}
// report a problem: a short form that goes to Lending's own problem-report Google Form (problems.json) and lands on
// the staff page's repair list. The email stays as a second way.
function problemForm(k,live){return '<form class="problem-form" data-h="'+esc(k.h)+'" data-n="'+esc(k.n)+'"><label><b>What\u2019s wrong</b><textarea name="what" required maxlength="300" rows="3" placeholder="Like: the battery door is cracked"></textarea></label>'
  +'<label><b>Your email, if you want a reply <span>(optional)</span></b><input name="email" type="email" maxlength="80" autocomplete="email"></label>'
  +'<button type="submit">Send to Lending</button><p class="problem-status" role="status"></p><a class="source-link" href="'+esc(problemLink(k,live))+'">Or report it by email</a></form>'}
document.addEventListener('submit',e=>{const f=e.target.closest('.problem-form');if(!f)return;e.preventDefault();
  const what=(f.elements.what.value||'').trim(),email=(f.elements.email.value||'').trim(),st=f.querySelector('.problem-status');if(!what){st.textContent='Say what is wrong.';return}
  f.querySelector('button').disabled=true;st.textContent='Sending...';
  fetch('problems.json?v='+Date.now()).then(r=>r.json()).then(P=>{if(!P.formUrl||!P.item||!P.what)throw Error('no form');const body=new URLSearchParams({[P.item]:f.dataset.n+' ('+f.dataset.h+')',[P.what]:what});if(P.email&&email)body.set(P.email,email);
    return fetch(P.formUrl,{method:'POST',mode:'no-cors',body})}).then(()=>{f.outerHTML='<p class="problem-done"><strong>Sent to Lending. Thanks!</strong> It\u2019s on the staff\u2019s repair list'+(email?', and they can write back to you':'')+'.</p>'})
    .catch(()=>{f.querySelector('button').disabled=false;st.textContent='It didn\u2019t send. Use the email link below instead.'})});
// an email to IDeATe's contact address with the item already filled in
function problemLink(k,live){
  const where=live?live.text:k.w;
  return 'mailto:help@ideate.cmu.edu?subject='+encodeURIComponent('Problem with '+k.n)+'&body='+mailBody('Hi IDeATe Lending,\n\nSomething is wrong with the '+k.n+' ('+where+').\n\nWhat is wrong: \nWhen I noticed: \n\nIts page: '+location.origin+location.pathname+(k.url||'?i='+(k.h||''))+'\n\nThank you!\n\nBest,\n[Your name]\n');
}
function kitsFor(k){const mine=KITS.filter(x=>x.parts.some(p=>p.pick.includes(k.n)));return mine.length?'<div class="side-block"><h2>Part of a project bundle</h2>'+mine.map(x=>'<a class="source-link" href="#kit-'+esc(x.id)+'">'+esc(x.name)+' \u2192</a>').join('')+'</div>':''}
// the dog shows on an item page only where it is holding that very thing: the tape measure and the headphones
function itemPose(k){
  if(k.n.startsWith('Measuring Tape'))return 'tape';
  if(k.n.startsWith('Shure SM-58'))return 'mic';
  if(k.n==='XLR Cable')return 'cable';
  return '';
}
// a student's suggestion for something Lending should get, as an email with the useful questions already in it
function wishMail(what){return 'mailto:help@ideate.cmu.edu?subject='+encodeURIComponent('Gear suggestion'+(what?': '+what:''))+'&body='+encodeURIComponent('Hi IDeATe Lending,\n\nI think Lending should get:\n'+(what||'')+'\n\nA link to it (if you have one): \n\nWhat I would use it for: \n\nFor a class? Which one: \n\nHow many people might use it: \n\nThank you!\n\nBest,\n[Your name]\n')}
function calendarPup(status){if(!document.querySelector('.pup-made'))status.insertAdjacentHTML('afterend',pup('calendar','pup-made'))}
function goneView(k){   // its sticker or an old link still lands somewhere that makes sense
  document.title=k.n+' \u00b7 IDeATe Lending';
  const same=K.filter(x=>x.t===k.t).slice(0,6);
  app.innerHTML='<a class="back" href="./">\u2190 All items</a><div class="lost-link">'+pup('surprised')+'<h1>'+esc(k.n)+'</h1><p><strong>Lending doesn\u2019t have this any more.</strong> Staff took it off the list. Ask at the desk in Hunt A29 if you need something like it.</p></div>'+(same.length?'<h2>Other '+esc(lowerKind(k.t))+'</h2><div class="item-grid">'+same.map(x=>'<a class="item-card" style="'+catStyle(x.c)+'" href="#i'+x.h+'"><span class="card-photo">'+thumbHtml(x)+'</span><div><strong>'+esc(x.n)+'</strong><small>'+esc(x.t)+'</small><span class="card-where"><i class="led" aria-hidden="true"></i>'+esc(x.in?x.w:'Ask at the desk')+'</span></div></a>').join('')+'</div>':'');
}
// Live availability under the shelf block. When every copy is out, the same kind of thing and the items the smart
// search finds closest are checked too, and the ones in right now are listed.
function attachAvail(k,loc){
  const id=catalogId(k),link=catalogUrl(k);
  loc.insertAdjacentHTML('afterend',RLAvail.blockHtml(id,link));
  const box=document.getElementById('avail');if(!box)return;
  RLAvail.get([id]).then(m=>{if(!box.isConnected)return;const r=m[id];RLAvail.fill(box,r,link);if(RLAvail.level(r)==='none')alternativesFor(k,box)});
}
const altMixed=t=>/accessor|adapter|parts|misc|peripheral|^other$|^stands$|^cables$/i.test(t);
const ALT_SKIP=new Set('and for the ext pin mic male female long short new old cable cables adapter usb with type camera microphone light stand small large mini audio video pro kit set tool tools power wireless digital card cricut dpa canon sony zoom rode dewalt oculus logitech akai novation shure epson manfrotto janome brother apple dell microsoft htc vive'.split(' '));
const altWords=n=>new Set((n.toLowerCase().match(/[a-z0-9]*[a-z][a-z0-9]*/g)||[]).filter(w=>w.length>=3&&!ALT_SKIP.has(w)));
const altShare=(a,b)=>{const A=altWords(a.n);return [...altWords(b.n)].some(w=>A.has(w))};
// Stand-ins Lending chose (substitutes.json, edited on the staff page). An item in a group only ever suggests the rest of its group.
let SUBS=null;const subsReady=()=>SUBS||(SUBS=fetch('substitutes.json?v='+Date.now()).then(r=>r.ok?r.json():{groups:[]}).catch(()=>({groups:[]})));
function alternativesFor(k,box){
  const own=catalogId(k),pool=K.filter(x=>x!==k&&catalogId(x)&&catalogId(x)!==own&&!/\breserve\b/i.test(x.n));   // reserve copies are held back, so not offered
  Promise.all([subsReady(),Meaning.similar(k.h).catch(()=>[])]).then(([subs,sim])=>{
    const mine=(subs.groups||[]).filter(g=>g.includes(k.n));
    if(mine.length){const names=[...new Set(mine.flat())].filter(n=>n!==k.n);const picks=names.map(n=>pool.find(x=>x.n===n)).filter(Boolean).slice(0,16);return picks.length&&showAlts(picks)}
    const near=new Map(sim),close=x=>near.get(x.h)||0;
    // Only things that could stand in for it. Grab-bag kinds (accessories, adapters, cables, stands, other) hold
    // unlike things, so there a pick has to share a real word of the name (MOUSE and MOUSE USB-C), or be nearly the same thing.
    // Brands and words like cable or adapter don't count: a Cricut pen is no stand-in for a Cricut mat.
    const same=pool.filter(x=>x.t===k.t&&(!altMixed(k.t)?close(x)>=0.6:altShare(k,x)&&close(x)>=0.7||close(x)>=0.85));
    const other=pool.filter(x=>!same.includes(x)&&(x.c===k.c&&altShare(k,x)&&close(x)>=0.7||close(x)>=0.88));
    const picks=[...same.sort((a,b)=>close(b)-close(a)),...other.sort((a,b)=>close(b)-close(a))].slice(0,16);
    if(picks.length)return showAlts(picks)});
  function showAlts(picks){
    return RLAvail.get(picks.map(catalogId)).then(m=>{
      if(!box.isConnected)return;
      const inNow=picks.filter(x=>/^(available|limited)$/.test(RLAvail.level(m[catalogId(x)]))).slice(0,4);
      box.insertAdjacentHTML('beforeend','<div class="avail-alts">'+pup('sad','pup-alts')+'<p><strong>'+(inNow.length?'In right now instead':'Nothing similar is in right now either')+'</strong></p>'+(inNow.length?'<ul>'+inNow.map(x=>{const r=m[catalogId(x)];return '<li><a href="#i'+esc(x.h)+'">'+esc(x.n)+'</a> <span class="card-avail" data-level="'+RLAvail.level(r)+'">'+RLAvail.cardHtml(r)+'</span></li>'}).join('')+'</ul>':'')+'</div>');
    })}
}
function itemView(k,fromConsole){
  app.style.setProperty('--cat',catColor(k.c));app.style.setProperty('--cat-ink',CAT_INK[k.c]||'#000');
  document.body.style.setProperty('--cat',catColor(k.c));document.body.style.setProperty('--cat-ink',CAT_INK[k.c]||'#000');document.body.classList.add('in-cat');   // the banner wears the colour the shelf lights in
  const live=fromConsole?consolePlace():null;
  const categoryRoute = '#t'+encodeURIComponent(k.c);
  const guide=guideFor(k), howto=howtoFor(k), group=k.c+'/'+k.t, related=(DATA.goes?.[group]||[]).filter(g=>K.some(a=>a.c+'/'+a.t===g));
  const manual=(k.r||[]).filter(r=>Array.isArray(r)&&/^https:\/\//.test(r[1]));
  document.title=k.n+' · IDeATe Lending';
  app.innerHTML='<nav class="item-crumbs" aria-label="Item path"><a class="back" href="./">← Browse items</a><a href="'+categoryRoute+'">'+esc(categoryName(k.c))+'</a></nav>'+reminderHtml(true,k.n)+'<div class="item-lead"><div class="item-summary"><p class="eyebrow">'+esc(categoryName(k.c))+' / '+esc(k.t)+'</p><h1>'+esc(k.n)+'</h1>'+heartHtml(k)+'<p class="intro">'+esc(introFor(k))+'</p>'+(goodFor(k)?'<p class="good-for"><strong>Good for</strong> '+esc(goodFor(k))+'</p>':'')+'<aside class="location"><small>Find it in Lending</small><strong>'+esc(live?live.text:k.in?k.w:'Ask at the desk · '+k.w)+'</strong><p>'+(live?'This is the shelf the console in Lending showed when you scanned it.'+availHtml(k):'Shelf locations can change.'+availHtml(k))+'</p></aside></div>'+photoHtml(k)+'</div>'+
  '<div class="guide-layout"><div class="guide-stack">'+(howto?howtoHtml(howto):'<section class="guide-section"><h2>Before you start</h2>'+listItems(guide.need)+'<p class="note">This is a preparation list. Confirm what comes in the loan with staff; accessories and supplies may be separate.</p></section><section class="guide-section"><h2>First steps</h2><ol>'+guide.start.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol></section>')+
  ((k.tips?.length||TIPS[k.n]||TIPS[group])?'<section class="guide-section"><h2>Useful tips</h2>'+listItems(k.tips?.length?k.tips:TIPS[k.n]||TIPS[group])+'</section>':'')+((howto&&!manual.length&&!MODEL_CHOICES[k.n])?(makerSupport(k.n)?'<section class="guide-section"><h2>Maker support</h2>'+external('Open '+makerSupport(k.n)[0]+'\u2019s own support site',makerSupport(k.n)[1])+'<p class="note">Read the model on the item to find its exact manual there.</p></section>':''):manualHtml(k,manual))+'</div><aside class="side-stack"><details class="side-block side-fold"><summary>Borrowing rules and late fees</summary><p>At checkout, confirm the exact model, included parts, condition, and return date with staff. For powered devices, test startup before leaving when possible.</p><p>Visit IDeATe Lending in Hunt Library basement, room A29, across from the elevator. Bring your CMU ID. Check current lending hours and borrowing rules before visiting.</p><p>During the semester, the normal loan is three days with a 6 p.m. due time. Weekends count; university holidays may shift the due date.</p><p>Loans cannot be renewed. Hand the item to staff in A29; drop boxes and other libraries do not count. Late fees run from $1 to $25 a day depending on what the item costs, and borrowing is blocked once fines reach $25.</p>'+external('Official IDeATe Lending rules','https://ideate.cmu.edu/resources/lending/index.html')+external('Full circulation policy','https://ideate.cmu.edu/resources/lending/ideate-circulation-policy.html')+external('Browse CMU’s '+categoryName(k.c)+' collection',collectionUrl(k.c))+'</details>'+(related.length?'<div class="side-block"><h2>Often used with</h2>'+related.map(g=>'<a class="source-link" href="#t'+encodeURIComponent(g)+'">'+esc(g.split('/')[1])+'</a>').join('')+'<p>Compatibility and availability vary by model.</p></div>':'')+''+kitsFor(k)+'<div class="side-block"><h2>Something wrong with it?</h2><p>Missing a part, broken, or this page is wrong? Tell the lending staff.</p>'+problemForm(k,live)+'</div></aside></div>';
  if (!location.search) app.querySelector('.back').href = '#';
  if(!fromConsole){const r=app.querySelector('.reminder-top'),lead=app.querySelector('.item-lead');if(r&&lead)lead.after(r)}   // browsing: the item comes first, the return reminder after it (from the console's code it stays on top: you are borrowing it)
  attachCalendar(k,fromConsole);
  // where it is: the room map and the console code share a band under the item (under the photo on a phone it comes first)
  const whereBand=()=>{const lead=app.querySelector('.item-lead');if(!lead)return null;let b=lead.querySelector('.item-where');if(!b){lead.insertAdjacentHTML('beforeend','<section class="item-where" aria-label="Where it is"></section>');b=lead.querySelector('.item-where')}return b};
  if(k.in){const map=whereHtml(k,live);if(map){whereBand().insertAdjacentHTML('afterbegin',map);attach3d(app)}}
  if(k.in&&k.h){const band=whereBand();if(band){band.insertAdjacentHTML('beforeend','<div class="item-code" id="item-code"><div class="kit-qr"></div><p><strong>Light its shelf in Lending.</strong> Hold this up to the scanner on the console and its shelf lights up on the model.</p></div>');showItemCode(k)}}
  if(liveAvail()){const loc=app.querySelector('.item-summary .location');if(loc)attachAvail(k,loc)}
  {const pose=itemPose(k),first=document.querySelector('.guide-stack .guide-section');if(pose&&first)first.insertAdjacentHTML('afterbegin',pup(pose,'pup-item'))}
  const modelChoice=document.getElementById('model-choice');
  if(modelChoice)modelChoice.addEventListener('change',()=>{const result=document.getElementById('model-result'),selected=MODEL_CHOICES[k.n].options[Number(modelChoice.value)];result.innerHTML=modelChoice.value===''||!selected?'If none matches, ask staff for the model number before using a manual.':external('Open '+selected[0]+' guide',selected[1]);});
  const modelNumber=document.getElementById('model-number');
  if(modelNumber)modelNumber.addEventListener('input',()=>{const term=modelNumber.value.trim();document.getElementById('manual-search').href=search(term?term+' official manual':k.n+' manufacturer manual')});
  const img=app.querySelector('.item-photo img');
  if(img)img.addEventListener('error',()=>{img.hidden=true;img.parentElement?.classList.add('photo-unavailable')});
  arrangeItem(fromConsole,k);
}
// The item page. What most people need comes first and calmly: the photo and what it is, then where it lives (a 3D
// room or a flat map, switched with one toggle), then how to use it. Whether it's in, which shelf and the console code
// stay with you in a card on the side as you scroll (on a phone, a bar along the bottom that opens to show the code).
// The borrowing rules are the same for everything, so they have their own page instead of repeating here.
function arrangeItem(fromConsole,k){
  const lead=app.querySelector('.item-lead');if(!lead)return;
  const el=(tag,cls,...kids)=>{const e=document.createElement(tag||'div');if(cls)e.className=cls;kids.filter(Boolean).forEach(k=>e.appendChild(typeof k==='string'?document.createTextNode(k):k));return e};
  const pick=s=>app.querySelector(s);
  const photo=pick('.item-photo'),loc=pick('.item-summary .location'),avail=pick('#avail'),where=pick('.item-where'),code=pick('#item-code'),reminder=pick('.reminder-top');
  const guides=pick('.guide-stack'),side=pick('.side-stack'),layout=pick('.guide-layout');
  const place=loc&&loc.querySelector('strong')?loc.querySelector('strong').textContent:'';
  const shelf=()=>{const p=el('p','pdp-shelf');p.innerHTML='<span class="pdp-tab" aria-hidden="true"></span><span><small>Find it in Lending</small>'+esc(place)+'</span>';return p};
  const main=el('div','pdp-main');
  main.appendChild(el('div','pdp-head',pick('.item-summary .eyebrow'),pick('.item-summary h1'),pick('.item-summary .heart-row')));
  main.appendChild(el('div','pdp-top'+(photo?'':' pdp-nophoto'),photo,el('div','pdp-about',pick('.item-summary .intro'),pick('.item-summary .good-for'))));
  // where it is: one place, a toggle between the 3D room and the flat map
  let startView=null;
  if(where){
    const flat=where.querySelector('.where-row'),d3=where.querySelector('.where-3d'),go=where.querySelector('.where-3d-go');
    const sec=el('section','pdp-where');sec.id='where';
    const seg=el('div','pdp-seg');seg.setAttribute('role','group');seg.setAttribute('aria-label','Map view');
    const b3=el('button','','3D room'),bf=el('button','','Flat map');[b3,bf].forEach(b=>{b.type='button';seg.appendChild(b)});
    const top=el('div','pdp-where-head',el('h2','','Where it is'),seg);
    const view=el('div','pdp-view',flat,d3);
    where.hidden=true;   // its 3D button stays in the page (it loads the room); the parts shown are moved into the view
    sec.append(top,shelf(),view,where);main.appendChild(sec);
    const bins=where.querySelector('.bin-where');if(bins)view.after(bins);   // which drawer or bin, under the map
    if(go)go.hidden=true;
    let loaded=false;
    const show=mode=>{
      if(mode==='3d'&&!go?.isConnected&&!loaded)mode='flat';                     // the 3D room could not load here
      b3.setAttribute('aria-pressed',String(mode==='3d'));bf.setAttribute('aria-pressed',String(mode!=='3d'));
      if(flat)flat.hidden=mode==='3d';
      if(mode==='3d'){if(loaded){d3.hidden=false}else{loaded=true;go.click();const watch=setInterval(()=>{if(!go.isConnected){clearInterval(watch);show('flat');b3.disabled=true}else if(!go.disabled){clearInterval(watch)}},300)}}
      else if(d3)d3.hidden=true;
      try{localStorage.setItem('rl-mapview',mode)}catch(e){}
    };
    b3.addEventListener('click',()=>show('3d'));bf.addEventListener('click',()=>show('flat'));
    let pref=null;try{pref=localStorage.getItem('rl-mapview')}catch(e){}
    if(!go||!d3)b3.disabled=true;
    startView=()=>show(pref||(matchMedia('(min-width: 1000px)').matches&&!matchMedia('(prefers-reduced-data: reduce)').matches?'3d':'flat'));   // once the page is in place
  }
  if(guides){const h=el('h2','pdp-section-title','How to use it');main.appendChild(h);
    const grid=el('div','pdp-guides');[...guides.children].forEach(c=>{const t=(c.querySelector('h2')||{}).textContent||'';
      c.classList.add('pdp-g-'+(/good to know|useful tips/i.test(t)?'know':/how to use|first steps/i.test(t)?'steps':/parts|before you start/i.test(t)?'parts':/what it is/i.test(t)?'what':'more'));grid.appendChild(c)});
    main.appendChild(grid)}
  // the rest, small, at the bottom: what goes with it, its kit, a problem to report, and the rules page
  const more=el('div','pdp-more');
  if(side)[...side.children].forEach(c=>{if(!c.matches('details'))more.appendChild(c)});
  const rules=el('div','side-block');rules.innerHTML='<h2>Borrowing rules</h2><p>Loan length, returns and late fees are the same for everything in Lending.</p><a class="source-link" href="#rules">Borrowing rules and late fees →</a>';more.appendChild(rules);
  main.appendChild(more);
  // the card that stays with you
  const card=el('aside','pdp-card');card.setAttribute('aria-label','Is it in, and where');
  if(place)card.appendChild(shelf());   // where it is and the code for the console first, then whether it is in
  if(code){const t=el('button','pdp-code-toggle','Code and reminder');t.type='button';t.setAttribute('aria-expanded','false');
    t.addEventListener('click',()=>{const open=!card.classList.contains('open');card.classList.toggle('open',open);t.setAttribute('aria-expanded',String(open));t.textContent=open?'Close':'Code and reminder'});
    card.append(t,code)}
  if(avail)card.appendChild(avail);
  if(reminder){const r=el('div','pdp-card-remind',reminder);if(fromConsole)card.classList.add('borrowing');card.appendChild(r)}   // the return reminder rides along with the code
  const note=loc&&loc.querySelector('p');if(note&&note.querySelector('a, strong')&&!liveAvail())card.appendChild(el('p','pdp-card-note',...note.childNodes));
  card.appendChild(el('a','pdp-rules-link','Borrowing rules and late fees')).href='#rules';
  // a device signed in as staff gets the item's staff tools right here; each opens the staff page with this item chosen
  let staff=false;try{staff=!!localStorage.getItem('rl-key')}catch(e){}
  if(staff&&k&&k.h){const box=el('div','pdp-staff');const go=(what,label)=>'<a href="staff.html#item='+encodeURIComponent(k.h)+'&do='+what+'">'+label+'</a>';
    box.innerHTML='<h2>Staff tools</h2><p>'+go('move','Move it to another shelf')+go('edit','Edit details or photo')+go('remove','Take it out of Lending')+'</p>';card.appendChild(box);
    box.querySelector('a[href*="do=remove"]').addEventListener('click',e=>{e.preventDefault();const to=e.currentTarget.href;
      staffConfirm('Take '+k.n+' out of Lending?','Students stop seeing it on the website, and the console stops finding it once it scans the change. It can be put back later from Edit an item.','Yes, continue',()=>{location.href=to})})}
  lead.textContent='';lead.className='item-lead pdp';lead.style.setProperty('--tab',getComputedStyle(app).getPropertyValue('--cat'));
  lead.append(main,card);
  if(layout)layout.remove();
  document.body.classList.add('has-pdp-bar');
  if(startView)startView();
  // on a phone the card is a small bar, so the similar things that are in move up into the page
  if(avail&&matchMedia('(max-width: 999px)').matches){const top=main.querySelector('.pdp-top');new MutationObserver((list,obs)=>{const alts=avail.querySelector('.avail-alts');if(alts&&top){top.after(alts);alts.classList.add('pdp-alts');obs.disconnect()}}).observe(avail,{childList:true})}
}
// staff extras on public pages: only on a device that holds the staff key (signed in on the staff page)
function staffSignedIn(){try{return !!localStorage.getItem('rl-key')}catch(e){return false}}
function staffConfirm(title,text,yes,onYes){
  const d=document.createElement('dialog');d.className='staff-confirm';
  d.innerHTML='<h2>'+esc(title)+'</h2><p>'+esc(text)+'</p><div class="row"><button type="button" value="no">Cancel</button><button type="button" class="danger" value="yes">'+esc(yes)+'</button></div>';
  document.body.appendChild(d);d.addEventListener('close',()=>d.remove());
  d.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{d.close();if(b.value==='yes')onYes()}));
  d.showModal();d.querySelector('button').focus();
}
// a row of shortcuts into the staff page, e.g. staffStrip([['tool=add','Add an item'],...])
function staffStrip(links){if(!staffSignedIn())return '';return '<div class="staff-strip"><strong>Staff</strong>'+links.map(([h,t])=>'<a href="staff.html#'+h+'">'+esc(t)+'</a>').join('')+'</div>'}
// One page for the rules every item shares, instead of the same fold on every item page
// the semesters from IDeATe's calendar, with the year, each break and a countdown to every return-by day
function termsHtml(){
  if(!Array.isArray(POLICY.terms)||!POLICY.terms.length)return '';
  const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),today=iso(new Date());
  const day=s=>new Date(s+'T12:00'),short=s=>day(s).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
  const away=s=>{const n=Math.round((day(s)-day(today))/864e5);return n<0?'passed':n===0?'today':n===1?'tomorrow':'in '+n+' days'};
  const before=s=>{const d=day(s);d.setDate(d.getDate()-1);return iso(d)};
  const title=t=>{const n=String(t.season||t.name||'Semester').replace(/ semester$/i,'');return n.charAt(0).toUpperCase()+n.slice(1)+' '+(t.year||(t.start||t.end||'').slice(0,4))};
  const terms=POLICY.terms.filter(t=>t.start&&t.end&&t.end>=today).sort((a,b)=>a.start<b.start?-1:1);if(!terms.length)return '';
  return '<section class="rules-terms"><h2>Dates</h2>'+terms.map(t=>{
    const now=t.start<=today;
    const rows=(now?[]:[[t.start,'Semester starts',away(t.start)]])
      .concat((t.breaks||[]).filter(b=>b.start&&b.name).map(b=>[before(b.start),'Everything back before '+b.name+(b.end&&b.end!==b.start?' ('+short(b.start).replace(/^\w+, /,'')+' to '+short(b.end).replace(/^\w+, /,'')+')':''),away(before(b.start))]))
      .concat([[t.end,'Everything back, end of the semester',away(t.end)]]).sort((a,b)=>a[0]<b[0]?-1:1);
    return '<h3>'+esc(title(t))+(now?' <span>now</span>':'')+'</h3><table class="rules-dates"><tbody>'+rows.map(r=>'<tr class="'+(r[2]==='passed'?'past':'')+'"><td>'+esc(short(r[0]))+'</td><td>'+esc(r[1])+'</td><td>'+esc(r[2])+'</td></tr>').join('')+'</tbody></table>'+
      '<p class="rules-loan">'+(t.mode==='request'?'By request only, for classes and departments.':'Loans are '+(Number(t.loanDays||POLICY.loanDays)||3)+' days, due at '+timeWords(t.dueTime||POLICY.dueTime).replace(/\.$/,'')+'.')+(t.hours?' Hours: '+esc(t.hours.replace(/\.$/,''))+'.':'')+'</p>'}).join('')
    +(POLICY.between==='loans'?'':'<p class="rules-loan">Nothing goes out between semesters or over winter break.</p>')+'</section>'}
function rulesView(){
  document.title='Borrowing rules · IDeATe Lending';
  app.innerHTML='<section class="catalog-hero"><div class="catalog-intro"><p class="catalog-location">Hunt Library · A29</p><h1>Borrowing rules</h1><p class="intro">Check loan periods, renewals, and what you need to bring.</p></div><img src="dog/calendar.png?v=3" width="189" height="200" alt=""></section>'+
    '<div class="rules-page"><section><h2>At checkout</h2><p>Confirm the exact model, the parts that come with it, its condition and your return date with staff. For powered devices, test that it starts before you leave when you can.</p></section>'+
    '<section><h2>Hours</h2>'+(t=>t?'<p class="rules-now"><strong>'+esc(t.text.replace(/\.$/,''))+'.</strong></p>':'')(todayLine())+(hoursHtml()||(POLICY.hours?'<p>'+esc(POLICY.hours.replace(/\.$/,''))+'.</p>':'<p>Lending hasn\u2019t posted its hours here yet. Check the <a href="https://ideate.cmu.edu/resources/lending/index.html" target="_blank" rel="noopener noreferrer">IDeATe Lending page\u00a0\u2197</a>.</p>')
      )
      +'<p>Lending is inside Hunt Library, so Hunt has to be open too: '+external('Hunt Library hours','https://www.library.cmu.edu/about/hours/hunt')+' '+external('IDeATe hours','https://ideate.cmu.edu/about/hours-of-operation.html')+'</p></section>'+
    '<section><h2>Where and what to bring</h2><p>IDeATe Lending is in the Hunt Library basement, room A29, across from the elevator. Bring your CMU ID, and check the hours before you go.</p></section>'+
    '<section><h2>How long you can keep it</h2>'+(POLICY.now?'<p class="rules-now"><strong>'+esc(POLICY.now.text)+'</strong></p>':'')+'<p>During the semester the normal loan is '+(Number(POLICY.loanDays)||3)+((Number(POLICY.loanDays)||3)===1?' day':' days')+', due at '+timeWords(POLICY.dueTime).replace(/\.$/,'')+'. Weekends count; university holidays may move the due date. Item pages can put the return in your calendar.</p>'+(semesterEndDate()?'<p><strong>Everything comes back by '+dayWords(semesterEndDate())+'</strong>, '+esc(POLICY.cutoffWhy||'the end of the '+(POLICY.semesterName||'semester'))+', whatever the loan.</p>'+(loanDaysLeft()<(Number(POLICY.loanDays)||3)?'<p>That is '+(loanDaysLeft()===0?'today':loanDaysLeft()===1?'tomorrow':loanDaysLeft()+' days away')+', so anything borrowed today is due then instead of the usual '+(Number(POLICY.loanDays)||3)+' days.</p>':''):'')+((POLICY.cutoffs||[]).length>1?'<p>Later return-by days this '+esc(POLICY.semesterName||'semester')+': '+POLICY.cutoffs.slice(1).map(c=>dayWords(new Date(c.date+'T12:00')).replace(/,? at .*$/,'')+' ('+esc(c.why)+')').join('; ')+'.</p>':'')+'<p>Borrowing over a mid-semester break needs Lending\u2019s OK: email help@ideate.cmu.edu at least two weeks before.</p>'+'</section>'+
    termsHtml()+'<section><h2>Returns and late fees</h2><p>Loans cannot be renewed. Hand the item to staff in A29: drop boxes and other libraries do not count. Late fees run from $1 to $25 a day depending on what the item costs, and borrowing is blocked once fines reach $25. For illness or an emergency, email help@ideate.cmu.edu before it is due.</p></section>'+
    '<section><h2>Official pages</h2>'+external('IDeATe Lending rules','https://ideate.cmu.edu/resources/lending/index.html')+external('Full circulation policy','https://ideate.cmu.edu/resources/lending/ideate-circulation-policy.html')+'</section></div>';
}
const lowerKind=t=>String(t).split(' ').map(w=>/^[A-Z0-9]{2,}s?$|[A-Z].*[A-Z]/.test(w)?w:w.toLowerCase()).join(' ');   // "SD Card Readers" -> "SD card readers"
const pup=(pose,cls)=>'<img class="pup '+(cls||'')+'" src="dog/'+pose+'.png?v=3" alt="" aria-hidden="true" loading="lazy">';   // drawings of Loki, Diana's dog, as decoration
// Asking Lending to get something, right where the search came up empty. With Lending's Google Form set up (requests.json)
// it sends quietly and shows on the staff page; until then it opens an email to Lending with everything filled in.
let REQ={};fetch('requests.json?v='+Date.now()).then(r=>r.ok?r.json():{}).then(j=>{REQ=j||{}}).catch(()=>{});
const wishSent=new Set();
// Requests other students already sent (only what and why, never emails), grouped so "VR headsets" and "vr headset" count as one.
// The form shows the closest ones so people tap "Me too" instead of typing their own wording.
const REQ_STOP=new Set(['a','an','the','some','of','for','and','or','to','with','please','pair','set','new','more','any','like']);
const reqWords=s=>String(s).toLowerCase().replace(/\(searched in .*\)$/,'').replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(w=>w&&!REQ_STOP.has(w)).map(w=>w.length>3&&/[^s]s$/.test(w)?w.slice(0,-1):w);
const reqKey=s=>reqWords(s).sort().join(' ');
let ASKED=null;
function csvRows(t){const out=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch==='"'&&t[i+1]==='"'){f+='"';i++}else if(ch==='"')q=false;else f+=ch}else if(ch==='"')q=true;else if(ch===','){row.push(f);f=''}else if(ch==='\n'){row.push(f);out.push(row);row=[];f=''}else if(ch!=='\r')f+=ch}if(f||row.length){row.push(f);out.push(row)}return out}
function askedReady(){if(ASKED)return Promise.resolve(ASKED);return fetch('requests.json?v='+Date.now()).then(r=>r.ok?r.json():{}).then(j=>{REQ=j||REQ;if(!REQ.sheetCsv)return ASKED=[];
  return fetch(REQ.sheetCsv+'&x='+Date.now()).then(r=>r.text()).then(t=>{const rows=csvRows(t).slice(1).map(r=>(r[1]||'').trim()).filter(x=>x&&!/^Problem: /.test(x));ASKED=reqGroups(rows);return ASKED})}).catch(()=>ASKED=[])}
function reqGroups(names){const gs=[];for(const raw of names){const name=raw.replace(/ \(searched in .*\)$/,'').trim(),k=reqKey(name);if(!k)continue;
  let g=gs.find(g=>g.key===k||editDist(g.key,k,k.length>8?2:1)<=(k.length>8?2:1));if(!g)gs.push(g={key:k,name,n:0,names:{}});g.n++;g.names[name]=(g.names[name]||0)+1}
  for(const g of gs)g.name=Object.entries(g.names).sort((a,b)=>b[1]-a[1])[0][0];return gs.sort((a,b)=>b.n-a.n)}
function askedLike(q){const w=new Set(reqWords(q));if(!ASKED||!w.size)return[];const k=reqKey(q);
  return ASKED.map(g=>[g,g.key===k||editDist(g.key,k,2)<=2?9:g.key.split(' ').filter(x=>w.has(x)||[...w].some(y=>y.length>3&&editDist(x,y,1)<=1)).length]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]||b[0].n-a[0].n).slice(0,3).map(x=>x[0])}
function drawAsked(f){const box=f.querySelector('.wish-asked');if(!box)return;const like=askedLike(f.elements.what.value);
  box.hidden=!like.length;box.innerHTML=like.length?'<p>Already asked for</p>'+like.map(g=>'<button type="button" data-metoo="'+esc(g.name)+'">'+esc(g.name)+' <span>'+g.n+(g.n===1?' person':' people')+' · Me too</span></button>').join(''):''}
document.addEventListener('input',e=>{const f=e.target.closest&&e.target.closest('.wish-form');if(f&&e.target.name==='what')drawAsked(f)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-metoo]');if(!b)return;const f=b.closest('.wish-form');f.elements.what.value=b.dataset.metoo;f.dataset.metoo='1';f.requestSubmit()});
function wishForm(q,c){
  askedReady().then(()=>document.querySelectorAll('.wish-form').forEach(drawAsked));
  if(wishSent.has(q.toLowerCase()))return '<div class="wish-form wish-done"><p><strong>Sent to Lending. Thanks!</strong></p></div>';
  return '<form class="wish-form" data-cat="'+esc(c||'')+'"><h3>Want Lending to get it?</h3>'
    +'<div class="wish-asked" hidden></div><label><b>What should Lending get</b><input name="what" required maxlength="120" value="'+esc(q)+'"></label>'
    +'<label><b>What would you use it for <span>(optional)</span></b><input name="why" maxlength="300" autocomplete="off"></label>'
    +'<label><b>Your email, if you want a reply <span>(optional)</span></b><input name="email" type="email" maxlength="80" autocomplete="email"></label>'
    +'<button type="submit">Send to Lending</button><p class="wish-status" role="status"></p></form>'}
document.addEventListener('submit',e=>{const f=e.target.closest('.wish-form');if(!f)return;e.preventDefault();
  const v=n=>(f.elements[n].value||'').trim(),what=v('what'),why=v('why'),email=v('email'),st=f.querySelector('.wish-status');if(!what){st.textContent='Say what Lending should get.';return}
  const cat=f.dataset.cat&&!f.dataset.metoo?' (searched in '+categoryName(f.dataset.cat)+')':'';
  if(REQ.formUrl&&REQ.what){const body=new URLSearchParams({[REQ.what]:what+cat});if(REQ.why&&why)body.set(REQ.why,why);if(REQ.email&&email)body.set(REQ.email,email);
    f.querySelector('button').disabled=true;st.textContent='Sending...';
    fetch(REQ.formUrl,{method:'POST',mode:'no-cors',body}).then(()=>{wishSent.add(what.toLowerCase());f.outerHTML='<div class="wish-form wish-done"><p><strong>Sent to Lending. Thanks!</strong> Staff see every request'+(email?', and can write back to you':'')+'.</p></div>'})
      .catch(()=>{f.querySelector('button').disabled=false;st.textContent='It didn\u2019t send. Check your connection and try again.'});return}
  location.href='mailto:help@ideate.cmu.edu?subject='+encodeURIComponent('Gear request: '+what)+'&body='+encodeURIComponent('Hi IDeATe Lending,\n\nCould Lending get: '+what+cat+'\n'+(why?'\nI would use it for: '+why+'\n':'')+(email?'\nYou can reach me at '+email+'\n':'')+'\nThanks!');
  st.textContent='Your email app opened with it filled in. Press send there.'});
// "Did you mean": each word that isn't in any item's name or kind is swapped for the closest word that is
// (one letter off for short words, two for longer ones), preferring words many items share. '' when nothing changes.
let VOCAB=null;
function vocab(){if(VOCAB)return VOCAB;VOCAB=new Map();for(const k of ALL){for(const w of (k.n+' '+k.t+' '+k.c).toLowerCase().match(/[a-z][a-z0-9]+/g)||[])if(w.length>2)VOCAB.set(w,(VOCAB.get(w)||0)+1)}return VOCAB}
function editDist(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let pp=null,prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const cur=[i];let low=i;for(let j=1;j<=b.length;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
    if(pp&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])cur[j]=Math.min(cur[j],pp[j-2]+1);low=Math.min(low,cur[j])}if(low>max)return max+1;pp=prev;prev=cur}return prev[b.length]}
function didYouMean(q){const V=vocab(),out=[];let changed=false;
  for(const w of q.toLowerCase().split(/\s+/).filter(Boolean)){const s=w.replace(/s$/,'');
    if(w.length<3||V.has(w)||V.has(s)||V.has(w+'s')||/\d/.test(w)){out.push(w);continue}
    const max=w.length<=5?1:2;let best='',bd=max+1,bc=0;
    for(const [v,c] of V){if(Math.abs(v.length-w.length)>max||v[0]!==w[0]&&max<2)continue;const d=editDist(w,v,max);if(d>max)continue;if(d<bd||d===bd&&c>bc){best=v;bd=d;bc=c}}
    if(best){out.push(best);changed=true}else out.push(w)}
  return changed?out.join(' '):''}
document.addEventListener('click',e=>{const b=e.target.closest('[data-fix]');if(!b)return;const q=document.getElementById('query');if(!q)return;q.value=b.dataset.fix;q.dispatchEvent(new Event('input',{bubbles:true}));q.focus()});
function emptyHtml(){const q=(document.getElementById('query')||{}).value||'';const c=(document.getElementById('category')||{}).value||'';
  const fix=q.trim()?didYouMean(q.trim()):'';
  return '<div class="empty-state">'+pup('tilt')+(fix?'<p class="did-you-mean">Did you mean <button type="button" class="link-button" data-fix="'+esc(fix)+'">'+esc(fix)+'</button>?</p>':'')+(q.trim()?'<p><strong>Lending does not list anything called “'+esc(q.trim())+'”'+(c?' in '+esc(categoryName(c)):'')+'.</strong></p><p>'+(c?'Tap the colour tile again to search every category. ':'')+'Try a shorter or more general word (tripod, mic, cable), or switch to <em>What it is good for</em> and say what you want to do. Staff at the desk in Hunt A29 can also tell you if something similar is kept under another name.</p><p><a class="source-link" href="https://cmu.primo.exlibrisgroup.com/discovery/search?query=any,contains,'+encodeURIComponent(q.trim())+'&vid=01CMU_INST:01CMU" target="_blank" rel="noopener">Search the whole CMU library catalog for it</a></p>'+wishForm(q.trim(),c):'<p>Nothing here, even after a good look around. Try a shorter name or another category.</p>')+'</div>'}
// a heart in the corner of every item card: tap to save without opening the item, then pick a folder if you like
function cardHeartHtml(h,name,kind){const on=kind==='kit'?savedGet().kits.includes(h):savedIn(h).length>0;
  return '<button type="button" class="card-heart" data-h="'+esc(h)+'"'+(kind?' data-kind="'+kind+'"':'')+' aria-pressed="'+on+'" aria-label="'+(on?'Saved: ':'Save ')+esc(name)+'"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="'+(on?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>'}
function itemCardHtml(k){
  const shelf=k.in?'<span class="card-where">Shelf: '+esc(k.w)+'</span>':'';
  return '<a class="item-card" style="'+catStyle(k.c)+'" href="#i'+k.h+'"><span class="card-photo">'+(k.h==='61bb28'?'<img class="card-thumb" src="quarter-inch-audio-cable-cutout.png" alt="" loading="lazy" decoding="async">':thumbHtml(k))+cardHeartHtml(k.h,k.n)+'</span><div><strong>'+esc(k.n)+'</strong><small>'+esc(k.t)+'</small>'+shelf+(liveAvail()&&catalogId(k)?'<span class="card-avail" data-avail="'+catalogId(k)+'"></span>':'')+'</div></a>';
}
function renderCards(rows, offset = 0){const target=document.getElementById('results');if(!target)return;const cards=rows.length?rows.map(itemCardHtml).join(''):emptyHtml(); if(offset)target.insertAdjacentHTML('beforeend',cards);else target.innerHTML=cards;if(liveAvail())RLAvail.watch(target);}
const homeSearch = { query: '', category: '', mode: 'name', all: false };
// A calm category grid with one representative item image for each collection.
const CAT_SKIP={'Photo & Video':"10-18mm Ultra Wide-Angle Contemporary Lens (Sony E-mount)"};
function categoryCards(){
  const cats=[...new Set(K.map(k=>k.c))].sort();
  return '<div class="home-categories">'+cats.map(c=>{
    const items=K.filter(k=>k.c===c);
    const picture=items.find(k=>photoFor(k)&&k.n!==CAT_SKIP[c]);
    return '<a class="home-category" style="'+catStyle(c)+'" href="#t'+encodeURIComponent(c)+'"><span class="home-category-copy"><span class="category-mark" aria-hidden="true"></span><strong>'+esc(categoryName(c))+'</strong><small>'+items.length+' items <span aria-hidden="true">↗</span></small></span><span class="home-category-photo" aria-hidden="true">'+(picture?thumbHtml(picture):'')+'</span></a>';
  }).join('')+'</div>';
}
function featuredCards(){
  const names=['AKG P420 Microphone','HDMI Cable','AAXA M6 Pico Projector','Canon EOS 6D Camera'];
  const picked=names.map(name=>K.find(k=>k.n.toLowerCase()===name.toLowerCase()&&photoFor(k))).filter(Boolean);
  if(picked.length<4){
    for(const k of K){if(picked.length>=4)break;if(photoFor(k)&&!picked.includes(k)&&!picked.some(x=>x.c===k.c))picked.push(k)}
  }
  return '<section class="home-featured" aria-labelledby="featured-heading"><div class="home-section-heading"><div><h2 id="featured-heading">Equipment guides</h2></div></div><div class="item-grid">'+picked.map(itemCardHtml).join('')+'</div></section>';
}
function listing(category='',type=''){
  const isHome = !category && !type;
  if (isHome) category = homeSearch.category;
  document.title='IDeATe Lending · Item guides';
  const categories=[...new Set(K.map(k=>k.c))].sort();
  const title = isHome ? 'Lending office' : esc(type || categoryName(category));
  // on a category's own page, its kinds of things are one tap away
  const kinds = !isHome && category ? [...new Set(K.filter(k=>k.c===category).map(k=>k.t))].sort((a,b)=>a.localeCompare(b)) : [];
  const kindLinks = kinds.length ? '<nav class="kind-links" aria-label="Kinds of '+esc(categoryName(category))+'"><a href="#t'+encodeURIComponent(category)+'"'+(!type?' aria-current="page"':'')+'>Everything</a>'+kinds.map(t=>'<a href="#t'+encodeURIComponent(category+'/'+t)+'"'+(t===type?' aria-current="page"':'')+'>'+esc(t)+'</a>').join('')+'</nav>' : '';
  app.innerHTML = `<section class="catalog-hero${isHome ? ' is-home' : ''}">
    <div class="catalog-intro">
      ${!isHome && type ? '<a class="hero-back" href="#t'+encodeURIComponent(category)+'">\u2190 '+esc(categoryName(category))+'</a>' : '<p class="catalog-location">Hunt Library \u00b7 A29</p>'}
      <h1>${isHome ? 'Find it in Lending' : title}</h1>
      ${isHome ? '' : '<p class="intro">'+(n=>n+(n===1?' item':' items')+' in Lending.')(K.filter(k=>k.c===category&&(!type||k.t===type)).length)+'</p>'}
      ${todayHtml()}
      ${isHome ? '<button type="button" class="link-button tour-start" data-tour="student">Take the site tour</button> <button type="button" class="link-button play-loki">Play Fetch, Loki!</button>' : ''}
    </div>
    <img src="dog/hero.png?v=2" width="280" height="300" alt="">
    ${kindLinks}
    <div class="catalog-search">
      <label for="query">Search the catalog</label>
      <div class="search-mode" role="group" aria-label="How to search">
        <button type="button" data-mode="name" aria-pressed="true">By item name</button>
        <button type="button" data-mode="use" aria-pressed="false">By project or use</button>
      </div>
      <div class="search-tools"><input id="query" type="search" autocomplete="off"><a class="scan-link" href="#scan" aria-label="Scan a sticker with your camera"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Scan</span></a></div>
      <select id="category" class="visually-hidden" aria-label="Filter by category" tabindex="-1">
        <option value="">All categories</option>
        ${categories.map(c=>'<option value="'+esc(c)+'"'+(c===category?' selected':'')+'>'+esc(categoryName(c))+'</option>').join('')}
      </select>
    </div>
  </section>
  <section class="catalog-list" aria-labelledby="browse-heading">
    <div class="catalog-list-heading"><h2 id="browse-heading"${isHome ? '' : ' class="visually-hidden"'}>${isHome ? 'Browse' : 'Items'}</h2><p class="result-count" id="count" role="status"></p><button class="catalog-clear" id="clear-filter" type="button" hidden>Clear search</button></div>
    <div id="kit-hits"></div>
    <div class="item-grid" id="results"></div>
    <button type="button" id="more-items" class="catalog-more" hidden>Show more items</button>
  </section>`;
  const q=document.getElementById('query'),c=document.getElementById('category');
  // the colour tiles drive the (hidden) category list: tap one to filter, tap it again for everything
  
  // Two ways to look. "Find an item" reads names and types only; a word nobody spelled that way gets one slip per word
  // (a wrong, missing, extra or swapped letter) against names only. "What it is good for" reads what each thing is
  // for and ranks by how many of the typed words fit, so a sentence like "record an interview outside" works.
  const nameHay=k=>(k.n+' '+k.t).toLowerCase(), catHay=k=>(k.n+' '+k.t+' '+k.c).toLowerCase();
  const sing=w=>w.length>4&&w.endsWith('ies')?w.slice(0,-3)+'y':w.length>4&&/(ches|shes|xes|sses)$/.test(w)?w.slice(0,-2):w.length>3&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w;
  const toks=t=>t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(sing);
  const NAME_ALSO={macbook:'laptop',mac:'laptop',computer:'laptop pc',notebook:'laptop',pc:'laptop alienware',tablet:'ipad intuos',drawing:'intuos ipad',mike:'microphone',cam:'camera webcam',camcorder:'camcorder',speakers:'speaker',charger:'supply',cord:'cable extension',wire:'cable',light:'light lamp',lamp:'light',stand:'stand tripod',keyboard:'keyboard midi',piano:'keyboard midi',headset:'headphone vr',earphone:'headphone',earbud:'headphone',recorder:'recorder zoom',memory:'sd usb',flashdrive:'usb memory',thumbdrive:'usb memory',screen:'screen monitor projector'};
  // "What it is good for" reads the type and the Good for list (written for this search), not the descriptions: a word used in passing
  // there ("recorded cleanly") made unrelated things come up
  const useHay=k=>(k.t+' '+goodFor(k)).toLowerCase();
  const near=(word,hay)=>{if(word.length<4)return false;word=word.replace(/ph/g,'f');hay=hay.replace(/ph/g,'f');return hay.split(/[^a-z0-9]+/).some(h=>{if(!h||h[0]!==word[0]||Math.abs(h.length-word.length)>1)return false;let i=0;while(i<word.length&&i<h.length&&h[i]===word[i])i++;if(i===word.length)return true;if(i>=h.length)return i+1===word.length;const rest=(a,b)=>h.slice(a)===word.slice(b);return rest(i+1,i+1)||rest(i+1,i)||rest(i,i+1)||(i+1<word.length&&h[i]===word[i+1]&&h[i+1]===word[i]&&rest(i+2,i+2))})};
  const FILLER=new Set('a an the to for of on in my i me it is and or with want need needs some something that this how do can make making use using good get myself me we our you your thing stuff only has have at into from up out new better more less very really just also than then when where which who will would should could try'.split(' '));
  const stem=w=>{let x=w.length>4?w.replace(/(ing|ed|es|s)$/,''):w; if(x.length>4)x=x.replace(/e$/,''); return x};   // measure, measuring, measured all become measur
  // everyday words on the left; any of the words on the right also counts as a match for them
  const ALSO={hang:'hammer level drill tape',poster:'level tape hammer',straight:'level',wall:'hammer drill level',shelf:'drill level screwdriver',nail:'hammer',screw:'screwdriver drill',bolt:'wrench socket',nut:'wrench socket',tighten:'wrench screwdriver socket',wire:'pliers cutters',cut:'cutters shears cricut pliers',glue:'glue',wood:'drill rotary hammer',length:'measuring tape caliper',size:'caliper measuring',
    movie:'camcorder camera projector screen',film:'camcorder camera video',watch:'projector screen dvd',shoot:'camera camcorder',video:'camcorder camera',vlog:'camera gimbal phone',photo:'camera lens',picture:'camera',portrait:'camera lens light',selfie:'phone tripod ring',shaky:'gimbal tripod',steady:'gimbal tripod',timelapse:'tripod camera',
    podcast:'microphone recorder interface',interview:'microphone recorder lavalier',voice:'microphone recorder',voiceover:'microphone',sing:'microphone interface',song:'microphone interface keyboard',band:'mixer microphone speaker',guitar:'interface cable amp',beat:'drum pad controller',dj:'mixer speaker controller',
    loud:'speaker pa',party:'speaker partybox',announce:'microphone speaker pa',concert:'pa mixer speaker',listen:'headphones speaker',echo:'blanket',quiet:'blanket',
    slide:'projector hdmi laser',presentation:'projector hdmi laser screen',present:'projector hdmi laser',tv:'hdmi monitor',screen:'monitor projector hdmi',laptop:'hdmi hub adapter monitor',zoom:'webcam microphone',call:'webcam microphone',meeting:'webcam microphone',stream:'webcam deck microphone',charge:'usb power',charger:'usb power',internet:'ethernet',wifi:'ethernet',
    dark:'light led',bright:'light led',lamp:'light led',glow:'light tube stick',colour:'rgb gel light',color:'rgb gel light',
    sew:'sewing',hem:'sewing hemmer foot',stitch:'sewing',clothes:'sewing iron steamer',costume:'sewing',wrinkle:'iron steamer',crease:'iron steamer',button:'buttonhole button',zipper:'zipper',sticker:'cricut',vinyl:'cricut',shirt:'cricut iron sewing',knit:'crochet',yarn:'crochet',
    game:'vr quest headset',vr:'headset quest vive rift',carry:'wagon',move:'wagon',heavy:'wagon',memory:'sd card',storage:'sd card usb',disc:'dvd bluray',cd:'dvd drive',tape:'measuring'};
  // Projects people ask for, and what Lending has for each, best first. A query that names a project gets this list
  // instead of the loose word match, so "hang a poster" brings levels and hammers, not a cassette tape player.
  // Triggers are word starts with a weight (2 = names the project, 1 = a hint); "a b" is a phrase. Picks are
  // "Category|Type" or ~a pattern on the item's name.
  const PROJECTS=[
    {kit:'interview',t:{interview:2,podcast:3,voiceover:3,'voice over':3,narrat:2,audiobook:3,record:1,talk:1,voice:1},
      pick:['Audio|Field Recorders','~Lavalier','~Shotgun','Audio|Microphones','Audio|Interfaces','Audio|Headphones','Audio|Stands','Audio|Sound Blankets','~XLR Cable']},
    {kit:'video',t:{film:2,video:2,movie:2,documentar:2,youtube:2,'music video':4,vlog:2,camcorder:2,shoot:1,scene:1,cinema:2},
      pick:['Photo & Video|Camcorders','Photo & Video|Mirrorless Cameras','Photo & Video|DSLR Cameras','~VideoMic|Shotgun|Wireless PRO|Lavalier','~Boompole','Photo & Video|Tripods','Photo & Video|Gimbals','Lighting|Lights','Lighting|Light Sticks','Cables & More|SD Cards']},
    {kit:'phone',t:{phone:2,tiktok:3,reel:2,selfie:3,iphone:2,vlog:1},
      pick:['~Phone Gimbal|Phone Tripod Mount|GorillaPod 1K|Compact Action Tripod','~Ring Light','~Wireless PRO|Lavalier','Lighting|Light Sticks']},
    {kit:'photo',t:{photo:2,portrait:3,headshot:3,'product shot':3,picture:2,camera:1,shoot:1,lens:1},
      pick:['Photo & Video|Mirrorless Cameras','Photo & Video|DSLR Cameras','Photo & Video|Lenses','Lighting|Lights','Lighting|Light Sticks','~Reflector','~Backdrop','Photo & Video|Tripods','~Lighting Gel','Cables & More|SD Cards']},
    {t:{timelapse:3,'time lapse':3,hyperlapse:3},pick:['Photo & Video|Tripods','~Camera Slider','~GoPro','Photo & Video|Mirrorless Cameras','Photo & Video|DSLR Cameras']},
    {kit:'stopmotion',t:{'stop motion':4,stopmotion:4,claymation:4,animat:2,dragonframe:4},
      pick:['~DragonFrame','Photo & Video|Mirrorless Cameras','Photo & Video|DSLR Cameras','Photo & Video|Tripods','Lighting|Lights','Lighting|Light Sticks']},
    {t:{'green screen':4,greenscreen:4,backdrop:3,background:1,chroma:3},pick:['~Backdrop','Lighting|Lights','Lighting|Stands','~Reflector','Lighting|Light Sticks']},
    {kit:'present',t:{present:2,slide:2,powerpoint:3,keynote:3,lecture:2,'movie night':4,screening:3,projector:3,pitch:2,talk:1,'give a talk':3,workshop:2,teach:2,class:1},
      pick:['Lighting|Projectors','Lighting|Projector Screens','Cables & More|HDMI Cables','~USB C to HDMI|Mini-DisplayPort to HDMI|DisplayPort to HDMI|Dongle','Cables & More|HDMI Adapters','Cables & More|Laser Pointers','~PartyBox|Bose|Computer Speaker','Cables & More|Extension Cords']},
    {kit:'projection',t:{'projection mapping':4,'project onto':4,projection:2,mapping:2,installation:2},
      pick:['Lighting|Projectors','Lighting|Projector Screens','Cables & More|HDMI Cables','Cables & More|HDMI Adapters','~USB C to HDMI|Mini-DisplayPort to HDMI|Dongle','Computing|Laptops']},
    {kit:'event',t:{event:2,party:2,concert:2,announce:2,'open mic':4,perform:2,gig:2,pa:3,speech:2,loud:2,outdoor:1,dj:3,dance:1},
      pick:['~Bose|PartyBox|BX8','Audio|Mixers','~SM58|Handheld|CAD 22|Beyerdynamic|Studio Wireless|Dual-Channel Wireless','Audio|Stands','~PA Speaker Stand','~XLR Cable','Cables & More|Power Strips','Cables & More|Extension Cords']},
    {t:{dj:4,turntabl:3,'beat match':4},pick:['Audio|MIDI Controllers','Audio|Mixers','Audio|Headphones','~Bose|PartyBox|BX8','Cables & More|Audio Cables']},
    {kit:'music',t:{music:2,song:2,beat:2,'music produc':4,'=producing':2,'=producer':2,'record music':4,sing:2,vocal:2,rap:2,album:2,mix:1,ableton:3},
      pick:['Audio|Interfaces','Audio|MIDI Controllers','Audio|Instruments','Audio|Microphones','Audio|Headphones','~JBL|Fostex','Cables & More|MIDI Cables','~Desktop Microphone Stand|Mic Stand']},
    {kit:'synth',t:{synth:3,midi:3,keyboard:1,electronic:2,drum:2,'drum pad':3},pick:['Audio|MIDI Controllers','Audio|Instruments','Audio|Interfaces','Cables & More|MIDI Cables','Audio|Headphones']},
    {kit:'band',t:{band:3,guitar:3,cello:3,instrument:2,ensemble:3,'live music':4,rehears:2},
      pick:['Audio|Mixers','~Stage Box','~DPA','Audio|Microphones','Audio|Interfaces','~Guitar Cable','~XLR Cable','Audio|Stands','Audio|Headphones']},
    {kit:'stream',t:{stream:3,livestream:3,twitch:3,zoom:2,meeting:2,webinar:3,'video call':4,call:1,webcam:3,obs:3},
      pick:['Computing|Webcams','~Stream Deck','~Desktop Microphone Stand|Studio Wireless|Yeti','Audio|Interfaces','~Ring Light','Lighting|Light Sticks','Audio|Headphones']},
    {kit:'vr',t:{vr:3,'virtual reality':4,headset:2,quest:3,oculus:3,vive:3,game:2,unity:2,'mixed reality':4,ar:2,metaverse:3},
      pick:['Virtual Reality|VR Headsets','Virtual Reality|Other','Virtual Reality|VR Accessories','Computing|Laptops','~Augmented Reality']},
    {t:{'3d scan':4,scan:2,depth:3,'motion capture':4,mocap:4,'hand tracking':4,track:1,kinect:3,gesture:3,'body tracking':4,capture:1,motion:1},
      pick:['~RealSense','~Kinect','~Leap','~Vive Tracker','Computing|Laptops']},
    {kit:'action',t:{'360':4,gopro:3,action:2,sport:2,helmet:2,'bike ride':3,biking:2,skate:2,underwater:2,pov:3},pick:['Photo & Video|360 Cameras','~GoPro','~Feiyu','~Compact Action Tripod','~GorillaPod']},
    {kit:'colour-light',t:{dmx:4,'stage light':4,mood:2,ambient:2,'light up':2,rgb:3,colour:1,color:1,gel:2,glow:2,theat:2,lighting:2},
      pick:['Lighting|DMX Lighting Control','Lighting|Light Sticks','Lighting|Lights','~Lighting Gel','Lighting|Stands']},
    {t:{'=light':2,dark:2,bright:2,lamp:3,illuminat:3,'=lights':2},pick:['Lighting|Lights','Lighting|Light Sticks','Lighting|Stands','~Lighting Gel','~Reflector']},
    {kit:'sew',t:{sew:3,costume:3,cloth:2,hem:3,alter:2,dress:2,quilt:3,embroider:3,fabric:2,stitch:3,zipper:3,button:1,tailor:3,cosplay:3},
      pick:['Soft Tech|Sewing Machines','Soft Tech|Sewing Accessories','Soft Tech|Irons','Soft Tech|Steamers','~SteamWave']},
    {kit:'press',t:{iron:3,wrinkl:3,crease:3,steam:3,press:2},pick:['Soft Tech|Irons','Soft Tech|Steamers','~SteamWave']},
    {kit:'cricut',t:{cricut:4,vinyl:3,sticker:3,decal:3,'heat transfer':3,'cut paper':4,papercraft:3,stencil:3,'t-shirt':2,shirt:1},pick:['Soft Tech|Cricut Machines','Soft Tech|Cricut Accessories','Soft Tech|Irons']},
    {kit:'build',t:{build:2,hang:3,poster:3,frame:2,shelf:2,shelv:2,furnitur:3,assembl:3,mount:2,drill:3,screw:3,nail:3,wall:2,level:2,straight:2,wood:2,bolt:2},
      pick:['Shop & Tools|Drills','Shop & Tools|Impact Drivers','Shop & Tools|Screwdrivers','Shop & Tools|Hammers','Shop & Tools|Levels','Shop & Tools|Measuring Tapes','Shop & Tools|Hand Tools','Shop & Tools|Socket Sets','~DCB107']},
    {kit:'small-parts',t:{model:2,prototyp:2,cardboard:3,glue:3,craft:2,sand:2,carv:3,engrav:3,foam:3,'small parts':4,trim:2,polish:2,cut:1,wood:1,diorama:3},
      pick:['Shop & Tools|Rotary Tools','Shop & Tools|Rotary Tool Accessories','Shop & Tools|Glue Guns','Shop & Tools|Heat Guns','Shop & Tools|Digital Calipers','Shop & Tools|Hand Tools']},
    {t:{robot:3,arduino:3,circuit:3,electronic:2,solder:3,'=wire':2,'=wiring':2,'heat shrink':4,breadboard:3,sensor:2,motor:2,battery:1,led:1,raspberry:3},
      pick:['~Bench Power Supply','~Needle Nose|Diagonal Cutting|Linesman','Shop & Tools|Heat Guns','Shop & Tools|Digital Calipers','~USB A to USB B','~Rechargeable AA','Shop & Tools|Glue Guns'],
      note:'No soldering irons are in Lending’s list; these help around an electronics build.'},
    {t:{bird:3,wildlife:3,'far away':3,faraway:3,telephoto:4,moon:2,stadium:2,'zoom lens':4,distant:2},
      pick:['~100mm-400mm|75mm-300mm','Photo & Video|Mirrorless Cameras','Photo & Video|DSLR Cameras','Photo & Video|Tripods','Cables & More|SD Cards']},
    {t:{jewel:3,macro:4,'close up':3,closeup:3,'close-up':3,etsy:3,product:2,tiny:2,small:1,insect:3,detail:2},
      pick:['~Macro|Micro-NIKKOR|Laowa','~Ring Light','Lighting|Light Sticks','Lighting|Lights','~Magic Arm|Clamp','Photo & Video|Tripods','Photo & Video|Mirrorless Cameras','Photo & Video|DSLR Cameras','~Reflector']},
    {t:{fix:2,repair:3,bike:3,bicycle:3,tighten:2,loose:2,broken:1,'take apart':3},
      pick:['Shop & Tools|Socket Sets','~Adjustable Wrench','Shop & Tools|Screwdrivers','Shop & Tools|Hand Tools','Shop & Tools|Drills']},
    {t:{measur:3,length:2,width:2,size:2,dimension:3,caliper:3,distanc:2},pick:['Shop & Tools|Digital Calipers','Shop & Tools|Measuring Tapes','Shop & Tools|Levels']},
    {t:{edit:3,editing:3,premiere:3,'final cut':4,photoshop:3,render:2,draw:2,illustrat:3,'digital art':4,design:1,laptop:2,computer:2},
      pick:['Computing|Laptops','Computing|Monitors','Computing|Tablets','~iPad Pro|iPad Mini','Cables & More|SD Card Readers','~^Keyboard USB|^MOUSE','Audio|Headphones']},
    {t:{'laser cut':4,lasercut:4,'laser engrav':4},pick:['Soft Tech|Cricut Machines','Soft Tech|Cricut Accessories'],
      note:'Lending has no laser cutters; a Cricut cuts paper, vinyl and thin card.'},
    {t:{carry:3,move:2,transport:3,haul:3,heavy:2,wagon:4},pick:['Cables & More|Wagons']},
    {t:{dvd:4,'blu-ray':4,bluray:4,disc:3,'cd ':2},pick:['Photo & Video|DVD Players','~BluRay|DVD DRIVE','Lighting|Projectors']},
    {t:{charg:3,power:2,outlet:3,battery:2,'extension cord':4,plug:2},pick:['Cables & More|Power Strips','Cables & More|Extension Cords','Cables & More|USB Power Supplies','Cables & More|Batteries','~DCB107']},
    {t:{echo:3,soundproof:4,'sound proof':4,acoustic:3,quiet:2,booth:2},pick:['Audio|Sound Blankets','Audio|Headphones']},
  ];
  const projectsFor=(words)=>{
    const text=' '+words.join(' ')+' ', keys=words.filter(w=>!FILLER.has(w)).map(stem);
    const hit=(trig)=>trig.startsWith('=')?words.includes(trig.slice(1)):trig.includes(' ')?text.includes(' '+trig):trig.length<4?keys.includes(trig)||words.includes(trig):keys.some(k=>k.startsWith(trig))||words.some(w=>w.startsWith(trig));
    const scored=PROJECTS.map(p=>[p,Object.entries(p.t).reduce((n,[trig,w])=>n+(hit(trig)?w:0),0)]).filter(x=>x[1]>=2);
    const best=Math.max(0,...scored.map(x=>x[1]));
    return scored.filter(x=>x[1]===best).map(x=>x[0])};
  const pickItems=(pool,projects)=>{const out=[],seen=new Set();
    for(const p of projects)for(const pick of p.pick){
      const m=pick.startsWith('~')?(re=>pool.filter(k=>re.test(k.n)))(new RegExp(pick.slice(1),'i')):(([c,t])=>pool.filter(k=>k.c===c&&k.t===t))(pick.split('|'));
      for(const k of m)if(!seen.has(k)){seen.add(k);out.push(k)}}
    return out};
  // the model's closeness (0 to 1) decides; the project list above still lifts its picks, and a word that appears in an
  // item's name or uses nudges it up. Below 0.27 nothing is really close, so the word match stands.
  const blendSmart=(pool,projects,base,sem)=>{const sim=k=>sem.items.get(k.h)??0,all=pool.map(k=>[k,sim(k)]),best=Math.max(0,...all.map(x=>x[1]));
    const picks=projects.length?pickItems(pool,projects):[];
    if(picks.length){const n=picks.length,rank=new Map(picks.map((k,i)=>[k,i]));
      return all.map(([k,v])=>[k,rank.has(k)?v+0.25+0.15*(1-rank.get(k)/n):v>=Math.max(0.5,best-0.04)?v:-1]).filter(x=>x[1]>=0).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,48)}
    if(best<0.27)return base;
    const lex=new Set(base);
    return all.filter(([k,v])=>v>=Math.max(0.27,best-0.13)).map(([k,v])=>[k,v+(lex.has(k)?0.05:0)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,24)};
  const selfs=new Map(),useWords=new Map(), wordsOf=k=>{if(!useWords.has(k.h||k.n))useWords.set(k.h||k.n,[...new Set((useHay(k)+' '+k.n.toLowerCase()).split(/[^a-z0-9]+/).filter(Boolean))]);return useWords.get(k.h||k.n)};
  const keysOf=words=>words.filter(w=>!FILLER.has(w)).map(stem).filter(w=>w.length>1);
  const has=(tokens,w)=>w.length<4?tokens.includes(w):tokens.some(t=>t.startsWith(w));       // whole words only: "phone" is not in "microphone"
  const alsoOf=w=>(ALSO[w]||ALSO[w.replace(/e$/,'')]||ALSO[w+'e']||'').split(' ').filter(Boolean);
  // A word that fits few things says more than one that fits many ("caliper" against "small"), so each word is worth
  // more the rarer it is. An everyday word that only fits through the list above counts for a bit less.
  const byUse=(pool,words)=>{const keys=[...new Set(keysOf(words))];if(!keys.length)return [];
    const all=K.map(wordsOf), worth={};
    for(const w of keys){const n=all.filter(t=>has(t,w)).length, also=alsoOf(w), m=also.length?all.filter(t=>also.some(a=>has(t,a))).length:0;
      worth[w]=[n?Math.min(3,Math.log(1+K.length/n)):0, m?0.7*Math.min(3,Math.log(1+K.length/m)):0, also]}
    // a thing that IS what was asked for (its name or kind says "light", "camcorder") ranks above one that only helps with it
    const self=k=>{if(!selfs.has(k))selfs.set(k,(k.n+' '+k.t).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(w=>w.length>4&&w.endsWith('ies')?w.slice(0,-3)+'y':w.length>3&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w));return selfs.get(k)};
    const scored=pool.map(k=>{const t=wordsOf(k),me=self(k);let sum=0,bonus=0;for(const w of keys){if(worth[w][0]&&has(t,w))sum+=worth[w][0];else if(worth[w][1]&&worth[w][2].some(a=>has(t,a)))sum+=worth[w][1];
      if(has(me,w))bonus+=1.2;else if(worth[w][2].some(a=>has(me,a)))bonus+=0.8}return [k,sum,sum?sum+bonus:0]}).filter(x=>x[1]>0);
    const best=Math.max(0,...scored.map(x=>x[1]));
    return scored.filter(x=>x[1]>=best*0.5).sort((a,b)=>b[2]-a[2]).slice(0,24).map(x=>x[0])};
  const kitsFor=words=>{const keys=[...new Set(keysOf(words))];if(!keys.length)return [];
    const scored=KITS.map(x=>{const t=(x.name+' '+x.parts.map(p=>p.role).join(' ')).toLowerCase().split(/[^a-z0-9]+/);const direct=keys.filter(w=>has(t,w)).length, soft=keys.filter(w=>!has(t,w)&&alsoOf(w).some(a=>has(t,a))).length;return [x,direct,direct+soft*0.5]}).filter(x=>x[1]>=Math.min(2,keys.length));
    const best=Math.max(0,...scored.map(x=>x[2]));
    return scored.filter(x=>x[2]===best).map(x=>x[0]).slice(0,2)};
  let mode = isHome ? homeSearch.mode : 'name';
  if (isHome) q.value = homeSearch.query;
  const modeButtons = [...app.querySelectorAll('.search-mode button')];
  function showSearchMode() {
    for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    q.placeholder = mode === 'use' ? 'Record an interview, hang a poster…' : 'Tripod, HDMI, Zoom recorder…';
  }
  showSearchMode();
  const pageSize = 48;
  const more = document.getElementById('more-items');
  const clear = document.getElementById('clear-filter');
  let matches = [], shown = 0;
  function drawPage(reset) {
    if (reset) shown = 0;
    renderCards(matches.slice(shown, shown + pageSize), shown);
    shown = Math.min(shown + pageSize, matches.length);
    more.hidden = shown >= matches.length;
    more.textContent = 'Show more items (' + (matches.length - shown) + ' remaining)';
  }
  more.addEventListener('click', () => {
    const firstNew = shown;
    drawPage(false);
    document.getElementById('results').children[firstNew]?.focus();
  });
  clear.addEventListener('click', () => { q.value = ''; if (isHome) c.value = ''; draw(); q.focus(); });   // a category page keeps its category
  function draw(){
    if (isHome) Object.assign(homeSearch, { query: q.value, category: c.value, mode });
    if(isHome)document.getElementById('browse-heading').textContent=q.value.trim()?'Search results':'Browse';
    const words=q.value.trim().toLowerCase().split(/\s+/).filter(Boolean), pool=K.filter(k=>(!c.value||k.c===c.value)&&(!type||k.t===type));
    let rows=pool, said='';
    let projects=[];
    let sem=null;
    if(words.length&&mode==='use'){projects=projectsFor(words);const picks=projects.length?pickItems(pool,projects):[],base=picks.length?picks:byUse(pool,words),qt=words.join(' ');
      sem=Meaning.cached(qt);rows=sem?blendSmart(pool,projects,base,sem):base;
      if(!sem){Meaning.load().then(async()=>{if(Meaning.state!=='ready')return null;const miss=K.filter(k=>!Meaning.has(k.h));if(miss.length)await Meaning.add(miss.map(k=>({h:k.h,text:meaningText(k)})));return Meaning.embed(qt)}).then(r=>{if(r&&mode==='use'&&q.isConnected&&q.value.trim().toLowerCase().split(/\s+/).filter(Boolean).join(' ')===qt)draw()})}
      said=rows.length?rows.length+(rows.length===1?' item':' items')+' good for that':'';const note=projects.find(p=>p.note);if(note&&rows.length)said+='. '+note.note}
    else if(words.length){
      // each word scores by where it lands: the kind of thing it is ("Microphones" for "mic") beats a word in the name,
      // which beats a part of a word ("microSD"). Plurals count as the same word, and a few everyday names map to Lending's.
      const scoreOf=k=>{const name=toks(k.n),type=toks(k.t),head=type[type.length-1]||'',hay=catHay(k),tight=k.n.toLowerCase().replace(/[^a-z0-9]+/g,'');let sum=0;
        for(const raw of words){const ws=[sing(raw)].concat((NAME_ALSO[raw]||NAME_ALSO[sing(raw)]||'').split(' ').filter(Boolean));let best=0;
          ws.forEach((w,i)=>{const cut=i?0.8:1,pre=t=>t.startsWith(w);let v=0;
            if(w.length<2){const prev=words[words.indexOf(raw)-1]||'';v=name.includes(w)||type.includes(w)?2:prev&&tight.includes(sing(prev)+w)?1:0}
            else if(head&&pre(head))v=4;else if(name.includes(w))v=3;else if(type.some(pre))v=2;else if(name.some(pre))v=1.5;else if(hay.includes(w)||hay.includes(raw)||(w.length>2&&tight.includes(w)))v=0.5;
            best=Math.max(best,v*cut)});
          if(!best)return 0;sum+=best}
        return sum};
      rows=pool.map(k=>[k,scoreOf(k)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
      if(!rows.length){rows=pool.filter(k=>{const hay=nameHay(k);return words.every(w=>hay.includes(w)||near(w,hay))});if(rows.length)said='Nothing spelled exactly like that. '+rows.length+(rows.length===1?' close match':' close matches')}
      if(!rows.length){const ks=[...new Set(keysOf(words))],need=ks.length<=2?ks.length:Math.ceil(ks.length/2);rows=byUse(pool,words).filter(k=>{const t=wordsOf(k);return ks.filter(w=>has(t,w)||alsoOf(w).some(a=>has(t,a))).length>=need});if(rows.length)said='No item has that name. '+rows.length+(rows.length===1?' item is':' items are')+' good for it'}
    }
    // the home page opens on the categories; a toggle switches to every item (and back)
    function homeToggle(all){const el=document.getElementById('count');
      el.innerHTML='<span class="view-toggle" role="group" aria-label="Show"><button type="button" data-view-all="0" aria-pressed="'+!all+'">Categories</button><button type="button" data-view-all="1" aria-pressed="'+all+'">Every item</button></span><span class="view-count">'+(all?K.length+' items':K.length+' items in '+categories.length+' categories')+'</span>';
      el.querySelectorAll('[data-view-all]').forEach(b=>b.addEventListener('click',()=>{const want=b.dataset.viewAll==='1';if(homeSearch.all!==want){homeSearch.all=want;draw()}}))}
    if(isHome&&!q.value.trim()&&!c.value&&!homeSearch.all){
      matches=[];document.getElementById('results').innerHTML=installHtml()+categoryCards()+featuredCards();more.hidden=true;clear.hidden=true;
      homeToggle(false);
      if(liveAvail())RLAvail.watch(document.getElementById('results'));
      document.getElementById('kit-hits').innerHTML='';return;
    }
    matches = rows; drawPage(true);
    clear.hidden = !q.value;
    document.getElementById('count').textContent = rows.length === 1 ? '1 matching item' : rows.length + ' matching items';
    if(isHome&&!q.value.trim()&&!c.value&&homeSearch.all)homeToggle(true);
    const projectKits=projects.filter(p=>p.kit).map(p=>KITS.find(x=>x.id===p.kit)).filter(Boolean);
    const smartKits=sem&&!projects.length?sem.kits.filter((x,i)=>x[1]>=0.45&&x[1]>=sem.kits[0][1]-0.04).slice(0,2).map(([id])=>KITS.find(x=>x.id===id)).filter(Boolean):[];
    const kits=projects.length?projectKits.slice(0,2):smartKits.length?smartKits:words.length&&(mode==='use'||/good for it/.test(said))?kitsFor(words):[];
    document.getElementById('kit-hits').innerHTML=kits.length?'<p class="result-count">A project bundle for this</p><div class="item-grid">'+kits.map(x=>'<a class="item-card kit-card" href="#kit-'+esc(x.id)+'"><div><strong>'+esc(x.name)+'</strong><span class="card-where">'+x.parts.length+' pieces, with shelves</span></div><span class="arrow" aria-hidden="true">\u2197</span></a>').join('')+'</div>':'';
    if(said&&mode==='use'&&words.length&&!sem&&Meaning.state==='loading')said+=' · smart search is loading';
    if(said){const fix=mode!=='use'&&/^Nothing spelled exactly/.test(said)?didYouMean(q.value.trim()):'';if(fix)document.getElementById('count').innerHTML='Did you mean <button type="button" class="link-button" data-fix="'+esc(fix)+'">'+esc(fix)+'</button>? '+(rows.length===1?'1 close match':rows.length+' close matches')+' below.';else document.getElementById('count').textContent=said}
    else if(words.length&&mode==='use'&&!rows.length)document.getElementById('count').textContent=kits.length?'':'No matches. Try describing the project in a few words.';
  }
  for (const button of modeButtons) button.addEventListener('click', () => { mode = button.dataset.mode; if (mode === 'use') Meaning.load(); showSearchMode(); q.focus(); draw(); });
  q.addEventListener('input',draw);c.addEventListener('change',()=>{type='';draw()});draw();
}
function roomView(){
  document.title='Room map · IDeATe Lending';
  const placed=(ROOM.units||[]).filter(u=>u.rect&&u.code!=='DOO');           // Doodads stands on top of Under the Desk: one block for both
  const itemsIn=code=>K.filter(k=>k.u===code);
  const nameOf=u=>u.code==='UND'?'Under the Desk + Doodads':u.name;
  const pos=r=>'left:'+(r[0]/2)+'%;top:'+(r[1]/1.5)+'%;width:'+Math.max(4,(r[2]-r[0])/2)+'%;height:'+Math.max(4,(r[3]-r[1])/1.5)+'%';
  const elsewhere=ROOM.units.filter(u=>!u.rect&&itemsIn(u.code).length);
  const unitHex=u=>'#'+(UNIT_COLORS[u.code]||0xc9c3b6).toString(16).padStart(6,'0');   // the colour the unit has in the 3D room
  app.innerHTML='<section class="catalog-hero room-hero"><div class="catalog-intro"><p class="catalog-location">Hunt Library \u00b7 A29</p><h1>Room map</h1><p class="intro">Select a shelving unit to see what’s on each shelf. '+esc(ROOM.synced&&ROOM.synced.at?'Shelves as the console had them on '+new Date(ROOM.synced.at).toLocaleDateString([], {month:'long',day:'numeric'})+'.':'Shelves as of the Nov 16 setup.')+'</p></div><img src="dog/map.png?v=3" width="251" height="240" alt="">'+
    '<div class="room-units" role="group" aria-label="Shelving units">'+placed.map(u=>'<button type="button" class="room-unit-pick" data-unit="'+esc(u.code)+'" style="--unit:'+unitHex(u)+'">'+esc(nameOf(u))+'</button>').join('')+'</div></section>'+
    '<div class="room-controls"><label for="room-unit-choice">Shelving unit</label><select id="room-unit-choice"><option value="">Choose a unit</option>'+placed.map(unit=>'<option value="'+esc(unit.code)+'">'+esc(nameOf(unit))+'</option>').join('')+'</select><button type="button" class="where-3d-go" id="room-flat">Show flat map</button></div>'+
    '<div class="room-layout"><div class="room-3d-wrap"><div id="room-3d" class="room3d room-3d-public" hidden></div><p class="room-3d-status" id="room-3d-status">Loading the 3D room...</p><div class="room-map2" id="room-map2" hidden aria-label="Top view of the lending room">'+
    (ROOM.desk||DESK_RECTS).map(r=>'<span class="room-desk" style="'+pos(r)+'"></span>').join('')+'<button type="button" class="room-mannequin" data-unit="MANNEQUIN" style="left:'+((ROOM.mannequin||[11,124])[0]/2)+'%;top:'+((ROOM.mannequin||[11,124])[1]/1.5)+'%" aria-label="Wade, the mannequin"><span>Wade</span></button>'+'<span class="room-tag room-tag-desk"'+(ROOM.desk?' style="left:'+(ROOM.desk[0][0]/2+1)+'%;top:'+(ROOM.desk[0][1]/1.5+1)+'%"':'')+'>Front desk</span><span class="room-door" style="top:'+(119/1.5)+'%;height:'+(30/1.5)+'%"></span><span class="room-tag room-tag-door">Way in</span>'+
    placed.map(u=>{const small=(u.rect[2]-u.rect[0])<12,tall=(u.rect[3]-u.rect[1])/1.5>(u.rect[2]-u.rect[0])/2*1.4;
      return '<button type="button" class="room-block'+(small?' small':'')+(tall?' tall':'')+'" data-unit="'+esc(u.code)+'" style="'+pos(u.rect)+';--cat:'+unitHex(u)+';--cat-ink:#1f1e1d"><span>'+esc(nameOf(u))+'</span></button>'}).join('')+
    '</div></div><div id="room-detail" class="room-detail"><h2>Choose a unit</h2><p>Tap a unit\u2019s name in the room, or choose it from the list above, to see every shelf and what is on it.</p></div></div>'+
    (elsewhere.length?'<p class="room-note"><strong>Kept outside this room:</strong> '+elsewhere.map(u=>esc(u.name)+' ('+itemsIn(u.code).length+')').join(', ')+'. Ask at the desk for these.</p>':'')+
    '<p class="room-note">Shelves are numbered from the bottom: shelf 1 is the lowest. In Lending, the console lights the exact shelf when you look an item up.</p>';
  const shelvesOf=unit=>{const m=new Map();(unit.boards&&unit.boards.length?unit.boards:[1]).forEach(b=>m.set(b,[]));itemsIn(unit.code).forEach(k=>{const b=boardFor(unit,k.s);if(!m.has(b))m.set(b,[]);m.get(b).push(k)});return [...m.entries()].sort((x,y)=>y[0]-x[0])};
  // A unit up close, drawn like the shelving itself: the top shelf at the top, shelf 1 at the bottom, and what is on each.
  // Tapping a shelf lights it in the 3D room.
  const caseHtml=(unit,title,pick)=>{const sh=shelvesOf(unit),col=unitHex(unit);
    return (title?'<h3 class="room-sub">'+esc(title)+'</h3>':'')+'<div class="unit-case" style="--case:'+col+'">'+sh.map(([b,items])=>
      '<div class="case-row'+(b===pick?' picked':'')+(items.length?'':' empty')+'" data-unit="'+esc(unit.code)+'" data-shelf="'+b+'"><button type="button" class="case-n" aria-label="Light shelf '+b+' in the room">'+b+'</button><div class="case-items">'+
      (items.length?items.map(k=>'<a href="#i'+k.h+'"><i style="background:'+catColor(k.c)+'"></i>'+esc(k.n)+'</a>').join(''):'<span>Empty</span>')+'</div></div>').join('')+'</div>'};
  const together=code=>code==='UND'||code==='DOO'?[code,code==='UND'?'DOO':'UND']:[code];   // Doodads stands on Under the Desk
  // one shelf up close: a picture of each thing on it
  const shelfZoom=(code,shelf)=>{const unit=ROOM.units.find(u=>u.code===code);if(!unit||!shelf)return '';const items=itemsIn(code).filter(k=>boardFor(unit,k.s)===shelf);
    return '<div class="shelf-zoom" style="--case:'+unitHex(code==='DOO'?ROOM.units.find(u=>u.code==='UND')||unit:unit)+'"><h3>'+esc(unit.name)+', shelf '+shelf+'</h3>'+
      (items.length?'<div class="shelf-zoom-grid">'+items.map(k=>'<a href="#i'+k.h+'" style="--cat:'+catColor(k.c)+'"><span class="sz-photo">'+thumbHtml(k)+'</span>'+esc(k.n)+'</a>').join('')+'</div>':'<p>Nothing is on this shelf right now.</p>')+'</div>'};
  const pickShelf=(code,shelf)=>{view?.mark([{unit:code,shelf,kind:'pick'}]);view?.focus(together(code),shelf);
    const z=document.getElementById('shelf-zoom');if(z)z.innerHTML=shelfZoom(code,shelf);
    document.querySelectorAll('#room-detail .case-row').forEach(r=>r.classList.toggle('picked',r.dataset.unit===code&&Number(r.dataset.shelf)===shelf))};
  const wholeRoom=()=>{view?.mark([]);view?.focus(null);app.querySelectorAll('.room-block.selected').forEach(b=>b.classList.remove('selected'));app.querySelectorAll('.room-unit-pick').forEach(b=>b.setAttribute('aria-pressed','false'));
    document.getElementById('room-unit-choice').value='';const d=document.getElementById('room-detail');d.classList.remove('unit-open');
    d.innerHTML='<h2>Choose a unit</h2><p>Tap a unit\u2019s name in the room, or choose it from the list above, to see every shelf and what is on it.</p>'};
  const showUnit=(code,shelf)=>{
    if(code==='MANNEQUIN'){const d=document.getElementById('room-detail');d.classList.add('unit-open');app.querySelectorAll('.room-block').forEach(b=>b.classList.remove('selected'));
      d.innerHTML='<div class="unit-head"><h2>Wade</h2><button type="button" class="room-whole">Whole room</button></div><img class="mannequin-photo" src="mannequin.jpg?v=1" alt="Wade, the Lending mannequin, in a hard hat, inflatable antlers, sunglasses and a mustache, holding a plaid stocking that says Wade"><p class="mannequin-note">Dressed to impress. Not for loan lol</p>';
      d.querySelector('.room-whole').addEventListener('click',wholeRoom);if(matchMedia('(max-width:780px)').matches)d.scrollIntoView({behavior:'smooth',block:'start'});return}
    const unit=ROOM.units.find(u=>u.code===(code==='DOO'?'UND':code)),detail=document.getElementById('room-detail');if(!unit)return;
    app.querySelectorAll('.room-block').forEach(b=>b.classList.toggle('selected',b.dataset.unit===unit.code));
    app.querySelectorAll('.room-unit-pick').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.unit===unit.code)));
    const doo=unit.code==='UND'?ROOM.units.find(u=>u.code==='DOO'):null;
    const parts=doo?[[doo,'Doodads, on top'],[unit,'Under the Desk']]:[[unit,'']];   // Doodads stands on top, so it is drawn above
    const things=parts.reduce((t,[u])=>t+itemsIn(u.code).length,0),boards=parts.reduce((t,[u])=>t+shelvesOf(u).length,0);
    document.getElementById('room-unit-choice').value=unit.code;
    detail.classList.add('unit-open');
    detail.innerHTML='<div class="unit-head"><h2>'+esc(nameOf(unit))+'</h2><button type="button" class="room-whole">Whole room</button></div><p class="unit-meta">'+boards+' shelves, '+things+(things===1?' item':' items')+'. Tap a shelf to see it up close.</p><div id="shelf-zoom">'+shelfZoom(code==='DOO'?'DOO':unit.code,shelf)+'</div>'+parts.map(([u,t])=>caseHtml(u,t,u.code===code||(!doo)?shelf:0)).join('');
    detail.querySelector('.room-whole').addEventListener('click',wholeRoom);
    detail.querySelectorAll('.case-row').forEach(row=>row.addEventListener('click',e=>{if(e.target.closest('a'))return;
      pickShelf(row.dataset.unit,Number(row.dataset.shelf));if(matchMedia('(max-width:780px)').matches)document.getElementById('room-3d').scrollIntoView({behavior:'smooth',block:'nearest'})}));
      detail.scrollTop=0;
    if(matchMedia('(max-width:780px)').matches)detail.scrollIntoView({behavior:'smooth',block:'start'});
  };
  app.querySelectorAll('.room-block').forEach(button=>button.addEventListener('click',()=>showUnit(button.dataset.unit)));
  app.querySelectorAll('.room-mannequin').forEach(button=>button.addEventListener('click',()=>showUnit('MANNEQUIN')));
  const openUnit=code=>{if(!code){wholeRoom();return}view?.mark([]);view?.focus(together(code));showUnit(code)};
  app.querySelectorAll('.room-unit-pick').forEach(button=>button.addEventListener('click',()=>{openUnit(button.dataset.unit);document.getElementById('room-detail').scrollIntoView({behavior:'smooth',block:'nearest'})}));
  document.getElementById('room-unit-choice').addEventListener('change', event => openUnit(event.target.value));
  const box = document.getElementById('room-3d');
  const status = document.getElementById('room-3d-status');
  const flatMap = document.getElementById('room-map2');
  const toggle = document.getElementById('room-flat');
  let view, flatSelected = false;
  function showMap(flat) {
    flatSelected = flat;
    box.hidden = flat || !view;
    flatMap.hidden = !flat;
    status.hidden = flat || !!view;
    toggle.textContent = flat ? 'Show 3D map' : 'Show flat map';
    if (view && !flat) view.resize();
  }
  toggle.addEventListener('click', () => showMap(!flatSelected));
  load3d().then(() => {
    if (!box.isConnected) return;
    box.hidden = false;
    view = Room3D.init(box, ROOM, (code, shelf) => itemsIn(code).filter(k => boardFor(ROOM.units.find(x => x.code === code) || {}, k.s) === shelf).length,
      (code, shelf) => { showUnit(code,shelf); if (shelf) pickShelf(code,shelf); else { view?.mark([]); view?.focus(together(code)); } },
      {unitColors:UNIT_COLORS,far:1.2,pickUnits:true,idleTip:'Drag to turn the room. Tap a unit\u2019s name to see all its shelves, or tap a shelf.'});
    if (!view) throw new Error('3D map unavailable');
    showMap(flatSelected);
  }).catch(() => {
    if (!box.isConnected) return;
    showMap(true);
    toggle.hidden = true;
  });
}
// a colour for each unit in the 3D room, far apart from its neighbours'
const UNIT_COLORS={TRN:0xe9a36b,CBL:0x6fb3d9,UND:0xe7c35c,DOO:0xb48be0,TRI:0x7cc88a,PV:0xe68aa6,LP:0x8fa0e8,AUDW:0x5cc2b0,AUD:0xf0a95c,CMP:0x9b8ae6,VR:0xe57373,ST1:0x75c9e0,ST2:0xd9b26a,SHOP:0x8fcf7a,DSK:0xc9a0dc};
// Kits: everything for one kind of project, each piece with its shelf. The first choice in each row is shown large; the others are alternatives.
// My loans was removed (Dec 2026): a list kept on one phone could disagree with what Lending's own system says is checked out.
try{localStorage.removeItem('rl-loans')}catch(e){}
// ---------- The code a kit page shows for the console: RL:KIT: and the page code of each first-choice piece
function kitCodeText(kit){return 'RL:KIT:'+kit.parts.map(p=>K.find(k=>k.n===p.pick[0])).filter(Boolean).slice(0,8).map(k=>k.h).join(',')}
let qrPromise;
function loadQR(){
  if (window.qrcode) return Promise.resolve();
  qrPromise ||= loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js')
    .catch(error => { qrPromise = undefined; throw error; });
  return qrPromise;
}
// An item page's code for the console: the same RL:KIT: code a kit uses, with just this item in it. The console shows it
// on its list screen and lights its shelf. It changes nothing, so it needs no PIN, and it works on the console as it is (5.14+).
// Any console code on the site opens big when clicked, so a phone or laptop held up to the scanner reads it easily
document.addEventListener('click',e=>{const q=e.target.closest&&e.target.closest('.kit-qr');if(!q||!q.querySelector('svg'))return;
  let d=document.getElementById('qr-big');if(!d){d=document.createElement('dialog');d.id='qr-big';d.className='qr-big';document.body.appendChild(d);d.addEventListener('click',ev=>{if(ev.target===d||ev.target.closest('.qr-big-close'))d.close()})}
  d.innerHTML='<div class="qr-big-code">'+q.innerHTML+'</div><p>Hold this up to the scanner on the console.</p><button type="button" class="qr-big-close">Close</button>';d.showModal()});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList&&e.target.classList.contains('kit-qr')){e.preventDefault();e.target.click()}});
function showItemCode(k){
  const box=document.getElementById('item-code');if(!box)return;
  loadQR().then(()=>{const q=qrcode(0,'M');q.addData('RL:KIT:'+k.h);q.make();const qr=box.querySelector('.kit-qr');qr.innerHTML=q.createSvgTag({cellSize:5,margin:4,scalable:true});qr.tabIndex=0;qr.setAttribute('role','button');qr.setAttribute('aria-label','Show the code bigger');qr.title='Click to make it bigger'}).catch(()=>box.remove());
}
function showKitCode(kit,box){
  const draw=()=>{const q=qrcode(0,'M');q.addData(kitCodeText(kit));q.make();box.innerHTML='<div class="kit-qr">'+q.createSvgTag({cellSize:5,margin:4,scalable:true})+'</div><p>Hold this up to the scanner on the console in Lending. The shelf of every piece lights up, each in its own colour.</p><p class="note">It lights the first choice in each row, up to 8 pieces, and changes nothing. The console needs version 5.14 or newer.</p>'};
  box.textContent='Making the code…';
  return loadQR().then(draw);
}
function placeOf(k){const u=(ROOM.units||[]).find(x=>x.code===k.u);return u&&u.rect&&u.shelves?u:null}
// The console lights a kit's pieces in these colours, in the order of its code (the first item of each piece, up to 8),
// and two pieces on the same shelf share one. The kit page uses the same colours so the two can be matched up.
const KIT_RGB=['#16c23a','#1f5bff','#ff7a00','#ff1fa0','#00c2c2','#f2c200'],KIT_HEX=[0x16c23a,0x1f5bff,0xff7a00,0xff1fa0,0x00c2c2,0xf2c200];
function kitColours(kit){
  const out={},seen=[];let j=0;
  kit.parts.forEach((p,pi)=>{const k=K.find(x=>x.n===p.pick[0]);if(!k||j>=8)return;const u=placeOf(k),spot=k.in&&u?u.code+'-'+boardFor(u,k.s):'';
    let c=j%6;const same=spot&&seen.find(x=>x.spot===spot);if(same)c=same.c;seen.push({spot,c});out[pi]=c;j++});
  return out;
}
function kitMapHtml(kit){
  const col=kitColours(kit),marks=new Map(),lit=[];
  kit.parts.forEach((p,i)=>{const k=p.pick.map(n=>K.find(x=>x.n===n)).filter(Boolean)[0];if(!k||!k.in||!placeOf(k))return;const u=placeOf(k),c=col[i]!==undefined?col[i]:0;
    const m=marks.get(k.u)||{u:k.u,chips:[],c:KIT_RGB[c]};m.chips.push([i+1,KIT_RGB[c]]);marks.set(k.u,m);lit.push(u.code+'-'+boardFor(u,k.s)+'-'+c)});
  return marks.size?'<div class="where-map kit-map"><h2>Where the pieces are</h2><p>Each shelf lights in the colour of its number in the list. The rest of the room fades back.</p><div class="where-3d room3d" hidden></div>'+miniRoomHtml([...marks.values()],'#c41230')+'<button type="button" class="where-3d-go" data-kit-shelves="'+esc(lit.join(' '))+'">See the pieces in 3D</button></div>':'';
}
// phones: the bundle's map can't sit beside the list, so a small map sticks to the top of the screen and lights only the
// piece you are looking at, with its name and shelf. One colour at a time instead of a rainbow you have to decode.
let kitFollowObs=null;
function kitFollow(){
  if(kitFollowObs){kitFollowObs.disconnect();kitFollowObs=null}
  const main=app.querySelector('.kit-main'),rows=[...app.querySelectorAll('.kit-row[data-u]')];
  if(!main||!rows.length||!matchMedia('(max-width: 999px)').matches)return;
  const box=document.createElement('div');box.className='kit-follow';box.setAttribute('aria-live','polite');
  box.innerHTML='<div class="kit-follow-map"></div><p class="kit-follow-cap"></p>';main.prepend(box);
  const pin=()=>{const h=document.querySelector('.site-header'),p=h&&getComputedStyle(h).position;box.style.top=(p==='sticky'||p==='fixed'?h.getBoundingClientRect().height:0)+'px'};pin();addEventListener('resize',pin);
  let now=null;
  const pick=row=>{if(!row||row===now)return;now=row;rows.forEach(r=>r.classList.toggle('kit-row-on',r===row));
    const d=row.dataset;box.querySelector('.kit-follow-map').innerHTML=miniRoomHtml([{u:d.u,n:d.n,c:'#c41230'}],'#c41230');
    box.querySelector('.kit-follow-cap').innerHTML='<strong><span class="kit-num">'+esc(d.n)+'</span>'+esc(d.name)+'</strong><span>'+esc(d.where)+'</span>'};
  pick(rows[0]);
  // the row whose middle is nearest the line just under the map is the one shown
  const update=()=>{const line=box.getBoundingClientRect().bottom+40;let best=rows[0],bd=1e9;rows.forEach(r=>{const q=r.getBoundingClientRect(),d=Math.abs((q.top+q.bottom)/2-line-q.height/4);if(d<bd){bd=d;best=r}});pick(best)};
  const onScroll=()=>{if(!document.body.contains(box)){removeEventListener('scroll',onScroll);return}requestAnimationFrame(update)};
  addEventListener('scroll',onScroll,{passive:true});kitFollowObs={disconnect:()=>removeEventListener('scroll',onScroll)};
  rows.forEach(r=>r.addEventListener('click',e=>{if(!e.target.closest('a'))pick(r)}));
}
function kitsView(id){
  const MERGED={stream:'interview',band:'music',press:'sew',projection:'present'};   // kits folded into another one
  const kit=KITS.find(x=>x.id===(MERGED[id]||id)), find=n=>K.find(k=>k.n===n);
  if(!kit){document.title='Project bundles \u00b7 IDeATe Lending';
    app.innerHTML='<div class="hero-row"><div><h1>Project bundles</h1><p class="intro">Pick what you are trying to do and get the full list to ask for, with the shelf for each piece.</p></div>'+pup('wave','pup-wave')+'</div><div class="item-grid kit-directory">'+KITS.map(x=>'<a class="item-card kit-card" href="#kit-'+esc(x.id)+'">'+cardHeartHtml(x.id,x.name,'kit')+'<div><strong>'+esc(x.name)+'</strong><span class="card-where">'+x.parts.length+' pieces</span></div><span class="arrow" aria-hidden="true">\u2197</span></a>').join('')+'</div>';return}
  document.title=kit.name+' \u00b7 IDeATe Lending';
  app.innerHTML='<a class="back" href="#kits">\u2190 All project bundles</a><div class="hero-row"><div><h1>'+esc(kit.name)+'</h1><div class="kit-save">'+cardHeartHtml(kit.id,kit.name,'kit')+'<span>Save this bundle</span></div><p class="intro">'+esc(kit.why)+'</p></div></div><div class="kit-body"><aside class="kit-side">'+kitMapHtml(kit)+
    '<div class="kit-light"><h2>Light the shelves in Lending</h2><p><button type="button" id="kit-code-go" class="kit-code-go">Show the code for the console</button></p><div id="kit-code" aria-live="polite"></div></div>'+reminderHtml(true,kit.name+' project bundle')+'</aside><div class="kit-main"><div class="kit-list">'+kit.parts.map((p,pi,all,kc=kitColours(kit))=>{const items=p.pick.map(find).filter(Boolean);if(!items.length)return '';const first=items[0];
    const pu=first.in&&placeOf(first),pc=KIT_RGB[kc[pi]!==undefined?kc[pi]:0];
    return '<div class="kit-row"'+(pu?' data-u="'+esc(pu.code)+'" data-b="'+boardFor(pu,first.s)+'" data-n="'+(pi+1)+'" data-name="'+esc(first.n)+'" data-where="'+esc(first.w)+'"':'')+'><p class="kit-role">'+(pu?'<span class="kit-num" style="--kc:'+pc+(pc==='#1f5bff'?';color:#fff':'')+'">'+(pi+1)+'</span>':'')+esc(p.role)+'</p><div class="kit-piece"><a class="item-card" href="#i'+first.h+'">'+thumbHtml(first)+'<div><strong>'+esc(first.n)+'</strong><span class="card-where">'+esc(first.in?first.w:'Ask at the desk')+'</span></div><span class="arrow" aria-hidden="true">\u2197</span></a>'+(pu?shelfStackHtml(pu,boardFor(pu,first.s),pc):'')+'</div>'+(items.length>1?'<p class="kit-or">or '+items.slice(1).map(k=>'<a href="#i'+k.h+'">'+esc(k.n)+'</a> ('+esc(k.in?k.w:'ask at the desk')+')').join(', or ')+'</p>':'')+'</div>'}).join('')+'</div><div class="guide-section kit-tip"><h2>Before you go</h2><p>'+esc(kit.tip)+'</p><p class="note">Each piece is checked out separately and may already be on loan. The desk has what is in today.</p></div></div></div>';
  attach3d(app);
  kitFollow();
  const go3d=matchMedia('(max-width: 999px)').matches?null:app.querySelector('.kit-map .where-3d-go');if(go3d)go3d.click();   // the 3D room opens by itself; the button then swaps back to the flat map
  document.getElementById('kit-code-go').addEventListener('click', async e => {
    const button = e.currentTarget, box = document.getElementById('kit-code');
    button.disabled = true;
    try { await showKitCode(kit, box); button.hidden = true; }
    catch { box.textContent = 'Could not make the code. Check your connection and try again.'; }
    finally { button.disabled = false; }
  });
  attachCalendar({n:kit.name+' project bundle',h:'kit-'+kit.id,url:'#kit-'+kit.id,list:kit.parts.map(p=>(p.pick.map(find).filter(Boolean)[0]||{}).n).filter(Boolean).join(', ')},false);
}
// ---- scanning stickers with a phone camera (#scan). Find a thing: scan its sticker, see its shelf.
// Check a shelf (staff): pick a shelf, scan everything on it, see what's missing and what belongs somewhere else.
let CODES=null;const codesReady=()=>CODES||(CODES=fetch('codes.json?v='+Date.now()).then(r=>r.ok?r.json():{codes:{}}).then(j=>j.codes||{}).catch(()=>({})));
// a shelf label holds the site's address for that shelf (…#shelf-CMP-4), so any phone camera opens it; LOC:CMP-4 works too
function codeToShelf(raw){const m=String(raw||'').trim().match(/(?:#shelf-|^LOC:)([A-Za-z0-9]+)-(\d+)\s*$/i);if(!m)return null;const u=ROOM.units.find(x=>x.code===m[1].toUpperCase());return u?{u,b:Number(m[2])}:null}
function codeToItem(map,raw){let c=String(raw||'').trim().toUpperCase();if(!c)return null;
  let h=map[c];if(!h){const m=c.match(/^[A-D](\d{8,})[A-D]$/);if(m)h=map[m[1]]}   // library barcodes sometimes come back with Codabar's start and stop letters
  return h?ALL.find(k=>k.h===h)||null:null}
// Codes that aren't an item's sticker: this site's own addresses (the console's screen, shared links), the console's
// codes, and anything else, which gets a message saying what it is instead of silence
function scanTarget(t){
  let u=null;try{if(/^https?:\/\//i.test(t))u=new URL(t)}catch(e){}
  const here=location.origin+location.pathname.replace(/[^\/]*$/,'');
  if(u&&(u.origin+u.pathname.replace(/[^\/]*$/,''))===here){const i=u.searchParams.get('i');
    if(i||u.hash.length>1)return {hash:i?'i'+i:u.hash.slice(1),href:u.search?u.href:''};
    return {hash:''}}
  if(u)return {msg:'<strong>That QR code goes to another website</strong> ('+esc(u.hostname)+'), not to anything in Lending.'};
  const m=/^RL:KIT:([0-9a-f,]+)$/i.exec(t);
  if(m){const hs=m[1].toLowerCase().split(',');if(hs.length===1&&ALL.some(k=>k.h===hs[0]))return {hash:'i'+hs[0]};
    const kit=KITS.find(x=>kitCodeText(x).toLowerCase()==='rl:kit:'+m[1].toLowerCase());if(kit)return {hash:'kit-'+kit.id};
    return {msg:'<strong>That’s a code for the console.</strong> Hold it up to the scanner on the console in Lending and it lights up the shelves.'}}
  if(/^RL[:|]/i.test(t))return {msg:'<strong>That’s a staff code for the console.</strong> Scan it at the console in Lending, not here.'};
  return null}
let scanner=null, scanGeneration=0;
async function stopScan(){scanGeneration++;if(!scanner)return;const s=scanner;scanner=null;try{await s.stop();s.clear()}catch(e){}}
async function startScan(box,onCode,status){
  const stopping=stopScan(), generation=scanGeneration;
  await stopping;status.textContent='Starting the camera…';
  try{if(!window.Html5Qrcode)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html5-qrcode/2.3.8/html5-qrcode.min.js');
    const F=Html5QrcodeSupportedFormats,s=new Html5Qrcode(box.id,{formatsToSupport:[F.QR_CODE,F.CODE_128,F.CODE_39,F.CODABAR,F.EAN_13,F.UPC_A,F.ITF],verbose:false});
    if(!box.isConnected||generation!==scanGeneration)return;
    let last='',at=0;
    await s.start({facingMode:'environment'},{fps:12,qrbox:(w,h)=>({width:Math.min(w*.85,340),height:Math.min(h*.5,180)})},text=>{if(!box.isConnected||scanner!==s)return;const now=Date.now();if(text===last&&now-at<6000){at=now;return}last=text;at=now;navigator.vibrate&&navigator.vibrate(40);onCode(text)},()=>{});
    if(!box.isConnected||generation!==scanGeneration){await s.stop();s.clear();return}
    scanner=s;status.textContent='Point the camera at a barcode or QR sticker.';
  }catch(e){if(generation!==scanGeneration)return;status.textContent=/Permission|NotAllowed/i.test(String(e))?'The camera is blocked. Allow it for this site in your browser settings, or type the code below.':'The camera didn’t start. Type the code under the barcode below instead.'}}
// One shelf, from its label: what lives on it, with pictures, and where it is in the room.
function shelfView(arg){const sh=codeToShelf('#shelf-'+arg);if(!sh){listing();return}const {u,b}=sh,name=u.code==='UND'?'Under the Desk':u.name;
  const items=K.filter(k=>k.u===u.code&&k.in&&boardFor(u,k.s)===b);document.title=name+', shelf '+b+' · IDeATe Lending';
  app.innerHTML='<div class="shelf-page"><a class="back" href="#room">← Room map</a><h1>'+esc(name)+', shelf '+b+'</h1><p class="intro">'+(b===1?'The bottom shelf. ':'Shelf '+b+', counting from the bottom. ')+items.length+(items.length===1?' item lives here.':' items live here.')+'</p>'
    +(items.length?'<div class="item-grid">'+items.map(itemCardHtml).join('')+'</div>':'<p>Nothing is listed on this shelf.</p>')+'<p><a class="source-link" href="#room">See it in the room</a> · <a class="source-link" href="#scan">Scan a sticker</a></p></div>';
  if(liveAvail())RLAvail.watch(app)}
// Printable labels, one per shelf: its QR code (the shelf's address on the site), the unit's colour, its name and number.
function labelsView(){document.title='Shelf labels · IDeATe Lending';
  const base=location.href.split('#')[0].split('?')[0],units=ROOM.units.filter(u=>u.shelves&&K.some(k=>k.u===u.code));
  const shelves=units.flatMap(u=>[...new Set(K.filter(k=>k.u===u.code).map(k=>boardFor(u,k.s)))].sort((a,b)=>a-b).map(b=>({u,b})));
  app.innerHTML='<div class="labels-page"><div class="labels-head"><a class="back" href="./">← Browse items</a><h1>Shelf labels</h1><p class="intro">'+shelves.length+' labels, one for each shelf with items on it. Print on sticker paper and put each on the front edge of its shelf. Scanning one with any phone opens that shelf; in audit mode it picks the shelf for you.</p><button type="button" id="labels-print">Print</button></div><div class="labels-grid" id="labels-grid">Making the codes…</div></div>';
  document.getElementById('labels-print').onclick=()=>print();
  loadQR().then(()=>{document.getElementById('labels-grid').innerHTML=shelves.map(({u,b})=>{const q=qrcode(0,'M');q.addData(base+'#shelf-'+u.code+'-'+b);q.make();
    return '<div class="shelf-label" style="--u:#'+((UNIT_COLORS[u.code]||0xc9c3b6).toString(16).padStart(6,'0'))+'">'+q.createSvgTag({cellSize:3,margin:1,scalable:true})+'<div><strong>'+esc(u.code==='UND'?'Under the Desk':u.name)+'</strong><span>Shelf '+b+'</span></div></div>'}).join('')})}
function scanView(arg){
  document.title='Scan a sticker · IDeATe Lending';
  const staff=staffSignedIn(),check=staff&&arg.startsWith('check');
  const units=ROOM.units.filter(u=>u.shelves&&K.some(k=>k.u===u.code));
  app.innerHTML='<div class="scan-page"><a class="back" href="./">← Browse items</a><h1>'+(check?'Check a shelf':'Scan a sticker')+'</h1>'
    +'<p class="intro">'+(check?'Pick the shelf, then scan everything on it. You see what’s there, what’s missing, and what belongs somewhere else.':'Point your phone’s camera at the barcode or QR sticker on an item to see which shelf it lives on.')+'</p>'
    +(check?'<div class="scan-pick"><label>Unit<select id="sc-unit">'+units.map(u=>'<option value="'+u.code+'">'+esc(u.code==='UND'?'Under the Desk':u.name)+'</option>').join('')+'</select></label><label>Shelf<select id="sc-shelf"></select></label></div>':'')
    +'<div class="scan-cam-wrap"><div id="scan-cam"></div><button type="button" id="scan-go">Start the camera</button></div><p id="scan-status" class="scan-status" role="status"></p>'
    +'<form id="scan-type" class="scan-type"><label for="scan-code">Or type the code under the barcode</label><div><input id="scan-code" autocomplete="off" autocapitalize="characters" placeholder="38482018929618 or MOUSE 72"><button type="submit">Look it up</button></div></form>'
    +'<div id="scan-out" class="scan-out" aria-live="polite"></div></div>';
  const out=document.getElementById('scan-out'),status=document.getElementById('scan-status'),cam=document.getElementById('scan-cam');
  const whereOf=k=>{const u=ROOM.units.find(x=>x.code===k.u);return u?(u.code==='UND'?'Under the Desk':u.name)+', shelf '+boardFor(u,k.s):k.w||'not on a shelf'};
  let handle;
  if(!check){handle=async raw=>{const sh=codeToShelf(raw);if(sh){location.hash='shelf-'+sh.u.code+'-'+sh.b;return}const k=codeToItem(await codesReady(),raw);
    if(k){await stopScan();status.textContent='Found: '+k.n+'. Opening it…';location.hash='i'+k.h;return}   // straight to its page: the shelf, the map, whether it's in
    const go=scanTarget(String(raw).trim());
    if(go&&go.hash!=null){await stopScan();status.textContent='Opening it…';if(go.href)location.href=go.href;else location.hash=go.hash;return}
    const miss=String(raw).trim();if(out.firstElementChild&&out.firstElementChild.dataset.code===miss)return;   // the same unknown code, seen again
    out.innerHTML='<p class="scan-miss" data-code="'+esc(miss)+'">'+(go&&go.msg||'<strong>The site doesn’t know this code.</strong> It isn’t on any item in Lending. If it’s on something from Lending, try the other barcode on it, or search for the item’s name.')+'</p>'}}
  else{
    const us=document.getElementById('sc-unit'),ss=document.getElementById('sc-shelf');let seen=new Map(),stray=[],unknown=[];
    const [u0,s0]=arg.slice(6).split('-');if(u0&&units.some(u=>u.code===u0))us.value=u0;
    const fillShelves=()=>{const u=units.find(x=>x.code===us.value),bs=[...new Set(K.filter(k=>k.u===u.code).map(k=>boardFor(u,k.s)))].sort((a,b)=>b-a);ss.innerHTML=bs.map(b=>'<option value="'+b+'">'+b+(b===1?' (bottom)':'')+'</option>').join('');if(s0&&bs.includes(Number(s0)))ss.value=s0};
    const expected=()=>{const u=units.find(x=>x.code===us.value),b=Number(ss.value);return K.filter(k=>k.u===u.code&&k.in&&boardFor(u,k.s)===b)};
    const draw=()=>{const exp=expected(),got=exp.filter(k=>seen.has(k.h)),missing=exp.filter(k=>!seen.has(k.h));
      out.innerHTML='<p class="scan-tally"><strong>'+got.length+' of '+exp.length+'</strong> items on this shelf scanned'+(stray.length?', <strong>'+stray.length+'</strong> from somewhere else':'')+'.</p>'
        +(stray.length?'<h2>Belongs somewhere else</h2><ul class="scan-list">'+stray.map(([k])=>'<li><a href="#i'+k.h+'">'+esc(k.n)+'</a><span>lives on '+esc(whereOf(k))+'</span></li>').join('')+'</ul>':'')
        +(missing.length?'<h2>Not scanned yet</h2><ul class="scan-list">'+missing.map(k=>'<li><a href="#i'+k.h+'">'+esc(k.n)+'</a><span>'+k.x+(k.x===1?' copy':' copies')+'</span></li>').join('')+'</ul>':exp.length?'<p><strong>Everything that lives here was scanned.</strong></p>':'')
        +(got.length?'<h2>Here</h2><ul class="scan-list">'+got.map(k=>'<li><a href="#i'+k.h+'">'+esc(k.n)+'</a><span>'+seen.get(k.h).size+' of '+k.x+' scanned</span></li>').join('')+'</ul>':'')
        +(unknown.length?'<h2>Stickers the site doesn’t know</h2><p>'+unknown.map(esc).join(', ')+'</p>':'')
        +'<div class="scan-actions"><button type="button" id="scan-copy" class="button-secondary">Copy this list</button><button type="button" id="scan-reset" class="button-secondary">Start this shelf again</button></div>';
      document.getElementById('scan-reset').onclick=()=>{seen=new Map();stray=[];unknown=[];draw()};
      document.getElementById('scan-copy').onclick=e=>{const u=units.find(x=>x.code===us.value);const t='Shelf check: '+u.name+', shelf '+ss.value+' ('+new Date().toLocaleString()+')\nNot scanned: '+(missing.map(k=>k.n).join('; ')||'none')+'\nBelongs elsewhere: '+(stray.map(([k])=>k.n+' (lives on '+whereOf(k)+')').join('; ')||'none')+(unknown.length?'\nUnknown stickers: '+unknown.join(', '):'');navigator.clipboard.writeText(t).then(()=>{e.target.textContent='Copied'})}};
    handle=async raw=>{const sh=codeToShelf(raw);if(sh&&units.includes(sh.u)){us.value=sh.u.code;fillShelves();ss.value=String(sh.b);seen=new Map();stray=[];unknown=[];draw();status.textContent=(sh.u.code==='UND'?'Under the Desk':sh.u.name)+', shelf '+sh.b+'. Now scan what is on it.';return}
      const map=await codesReady(),k=codeToItem(map,raw),code=String(raw).trim().toUpperCase();
      if(!k){if(!unknown.includes(code))unknown.push(code)}
      else if(expected().includes(k)){if(!seen.has(k.h))seen.set(k.h,new Set());seen.get(k.h).add(code)}
      else if(!stray.some(([x,c])=>c===code))stray.push([k,code]);
      draw()};
    us.onchange=()=>{fillShelves();seen=new Map();stray=[];unknown=[];draw()};ss.onchange=()=>{seen=new Map();stray=[];unknown=[];draw()};fillShelves();draw();
  }
  document.getElementById('scan-go').onclick=e=>{e.target.hidden=true;cam.classList.add('on');startScan(cam,handle,status)};
  document.getElementById('scan-type').onsubmit=e=>{e.preventDefault();const i=document.getElementById('scan-code');if(i.value.trim()){handle(i.value);i.value=''}};
}
addEventListener('hashchange',()=>{if(!location.hash.startsWith('#scan')&&!location.hash.startsWith('#audit'))stopScan()});
// ---- audit mode: staff walk a unit (or the whole room) shelf by shelf, scanning what is on each one. The walk is kept on
// this device, so it can stop and pick up again; a bar on every page says it is on. The end shows what is missing and
// what is on the wrong shelf, with a link that opens the staff page's move tool for each one.
const AUDIT_KEY='rl-audit';
const auditGet=()=>{try{return JSON.parse(localStorage.getItem(AUDIT_KEY)||'null')}catch(e){return null}};
const auditPut=a=>{try{a?localStorage.setItem(AUDIT_KEY,JSON.stringify(a)):localStorage.removeItem(AUDIT_KEY)}catch(e){}};
const unitName=u=>u.code==='UND'?'Under the Desk':u.name;
function auditShelves(scope){const pick=scope==='all'?null:new Set(String(scope).split(','));const units=ROOM.units.filter(u=>u.shelves&&K.some(k=>k.u===u.code)&&(!pick||pick.has(u.code)));
  return units.flatMap(u=>[...new Set(K.filter(k=>k.u===u.code&&k.in).map(k=>boardFor(u,k.s)))].sort((a,b)=>a-b).map(b=>u.code+'-'+b))}
function auditBarHtml(){const a=auditGet();if(!a||!a.shelves||!a.shelves.length)return '';const [uc,b]=a.shelves[a.at].split('-'),u=ROOM.units.find(x=>x.code===uc);
  return '<div class="audit-bar" role="status"><span><strong>Audit mode</strong> '+esc(u?unitName(u):uc)+', shelf '+b+' · '+(a.at+1)+' of '+a.shelves.length+'</span><a href="#audit">Back to the audit</a></div>'}
function auditView(arg){
  document.title='Audit · IDeATe Lending';
  if(!staffSignedIn()){app.innerHTML='<div class="scan-page"><a class="back" href="./">← Browse items</a><h1>Audit</h1><p class="intro">Audit mode is for Lending staff. Sign in on the <a href="staff.html">staff page</a> on this device first.</p></div>';return}
  if(arg.startsWith('start=')){const scope=decodeURIComponent(arg.slice(6)),shelves=auditShelves(scope);if(shelves.length)auditPut({scope,shelves,at:0,res:{},started:new Date().toISOString()});location.replace('#audit');return}
  const a=auditGet();
  if(!a){app.innerHTML='<div class="scan-page"><a class="back" href="staff.html">← Staff page</a><h1>Audit</h1><p class="intro">No audit going. Start one from the staff page: pick a unit or the whole room.</p></div>';return}
  const byKey=key=>{const [uc,b]=key.split('-');return {u:ROOM.units.find(x=>x.code===uc),b:Number(b)}};
  const expected=key=>{const {u,b}=byKey(key);return K.filter(k=>k.u===u.code&&k.in&&boardFor(u,k.s)===b)};
  const whereOf=k=>{const u=ROOM.units.find(x=>x.code===k.u);return u?unitName(u)+', shelf '+boardFor(u,k.s):k.w||'not on a shelf'};
  const resOf=key=>a.res[key]||(a.res[key]={seen:{},stray:[],unknown:[]});
  if(arg==='done'){stopScan();auditSummary(a,expected,byKey,whereOf);return}
  app.innerHTML='<div class="scan-page audit-page"><div class="audit-top"><a class="back" href="staff.html">← Staff page</a><button type="button" class="link-button" id="aud-stop">Stop the audit</button></div>'
    +'<div class="audit-head"><h1 id="aud-title"></h1><label class="audit-jump"><span id="aud-count"></span><select id="aud-pick" aria-label="Go to a shelf"></select></label></div>'
    +'<div id="aud-room" class="room3d audit-room"></div>'
    +'<div class="audit-scan"><div class="scan-cam-wrap"><div id="scan-cam"></div><button type="button" id="scan-go">Scan stickers</button></div><p id="scan-status" class="scan-status" role="status"></p>'
    +'<form id="scan-type" class="scan-type"><label for="scan-code">Or type a sticker code</label><div><input id="scan-code" autocomplete="off" autocapitalize="characters" placeholder="MOUSE 72"><button type="submit">Add</button></div></form></div>'
    +'<div id="scan-out" class="scan-out" aria-live="polite"></div>'
    +'<div class="audit-nav"><button type="button" id="aud-prev" class="button-secondary">Previous shelf</button><button type="button" id="aud-next">Next shelf</button></div></div>';
  const out=document.getElementById('scan-out'),status=document.getElementById('scan-status'),cam=document.getElementById('scan-cam'),pick=document.getElementById('aud-pick');
  let view=null;
  const go=i=>{if(i<0||i>=a.shelves.length)return;a.at=i;status.textContent='';draw()};
  const draw=()=>{const key=a.shelves[a.at],{u,b}=byKey(key),r=resOf(key),exp=expected(key),got=exp.filter(k=>r.seen[k.h]),missing=exp.filter(k=>!r.seen[k.h]);
    document.getElementById('aud-title').textContent=unitName(u)+', shelf '+b;
    document.getElementById('aud-count').textContent=(a.at+1)+' of '+a.shelves.length;
    pick.innerHTML=a.shelves.map((k,i)=>{const x=byKey(k);return '<option value="'+i+'">'+(a.res[k]?'✓ ':'')+esc(unitName(x.u))+', shelf '+x.b+'</option>'}).join('');pick.value=String(a.at);
    if(view)view.mark([{unit:u.code,shelf:b,kind:'pick'}]);
    const list=(title,rows,open)=>rows.length?'<details class="audit-list"'+(open?' open':'')+'><summary>'+title+' ('+rows.length+')</summary><ul class="scan-list">'+rows.join('')+'</ul></details>':'';
    out.innerHTML='<p class="scan-tally"><strong>'+got.length+' of '+exp.length+'</strong> found'+(r.stray.length?', <strong>'+r.stray.length+'</strong> from somewhere else':'')+'.</p>'
      +(exp.length&&!missing.length?'<p><strong>Everything that lives here was found.</strong></p>':'')
      +list('Not found yet',missing.map(k=>'<li><span>'+esc(k.n)+'</span><button type="button" class="link-button" data-here="'+k.h+'">It’s here</button></li>'),missing.length<=8)
      +list('Belongs somewhere else',r.stray.map(([h])=>{const k=ALL.find(x=>x.h===h);return k?'<li><span>'+esc(k.n)+'</span><span>lives on '+esc(whereOf(k))+'</span></li>':''}),true)
      +(r.unknown.length?list('Stickers the site doesn’t know',r.unknown.map(c=>'<li><span>'+esc(c)+'</span></li>'),true):'')
      +(got.length?list('Found',got.map(k=>'<li><span>'+esc(k.n)+'</span></li>'),false):'');
    document.getElementById('aud-prev').disabled=a.at===0;
    document.getElementById('aud-next').textContent=a.at===a.shelves.length-1?'Finish and see the results':'Next shelf';
    auditPut(a)};
  pick.onchange=()=>go(Number(pick.value));
  // the room: click any shelf in the audit to go to it
  load3d().then(()=>{const box=document.getElementById('aud-room');if(!box)return;
    view=Room3D.init(box,ROOM,(code,shelf)=>K.filter(k=>k.u===code&&k.in&&boardFor((ROOM.units.find(x=>x.code===code)||{}),k.s)===shelf).length,(code,n)=>{const u=ROOM.units.find(x=>x.code===code);if(!u)return;const i=a.shelves.indexOf(code+'-'+boardFor(u,n));if(i>=0)go(i);else status.textContent='That shelf isn’t part of this audit.'},{maxH:280,idleTip:'Click a shelf to check it.'});
    if(view){const {u,b}=byKey(a.shelves[a.at]);view.mark([{unit:u.code,shelf:b,kind:'pick'}])}else box.hidden=true}).catch(()=>{const box=document.getElementById('aud-room');if(box)box.hidden=true});
  out.addEventListener('click',e=>{const h=e.target.closest('[data-here]');if(!h)return;resOf(a.shelves[a.at]).seen[h.dataset.here]=['by hand'];draw()});
  const handle=async raw=>{const key=a.shelves[a.at],r=resOf(key),sh=codeToShelf(raw);
    if(sh){const i=a.shelves.indexOf(sh.u.code+'-'+sh.b);if(i>=0){go(i);status.textContent='Now on '+unitName(sh.u)+', shelf '+sh.b+'.'}else status.textContent='That shelf isn’t part of this audit.';return}
    const map=await codesReady(),k=codeToItem(map,raw),code=String(raw).trim().toUpperCase();
    if(!k){if(!r.unknown.includes(code))r.unknown.push(code)}
    else if(expected(key).includes(k)){(r.seen[k.h]=r.seen[k.h]||[]);if(!r.seen[k.h].includes(code))r.seen[k.h].push(code)}
    else if(!r.stray.some(([,c])=>c===code))r.stray.push([k.h,code]);
    status.textContent=k?k.n:'Unknown sticker: '+code;draw()};
  document.getElementById('aud-prev').onclick=()=>{if(a.at>0){go(a.at-1);scrollTo({top:0,behavior:'smooth'})}};
  document.getElementById('aud-next').onclick=()=>{if(a.at<a.shelves.length-1){go(a.at+1);scrollTo({top:0,behavior:'smooth'})}else{auditPut(a);location.hash='audit-done'}};
  document.getElementById('aud-stop').onclick=e=>{if(e.target.dataset.sure){auditPut(null);stopScan();location.href='staff.html'}else{e.target.dataset.sure='1';e.target.textContent='Tap again to throw this audit away'}};
  document.getElementById('scan-go').onclick=e=>{e.target.hidden=true;cam.classList.add('on');startScan(cam,handle,status)};
  document.getElementById('scan-type').onsubmit=e=>{e.preventDefault();const i=document.getElementById('scan-code');if(i.value.trim()){handle(i.value);i.value=''}};
  draw();
}
function auditSummary(a,expected,byKey,whereOf){
  const rows=a.shelves.map(key=>{const {u,b}=byKey(key),r=a.res[key]||{seen:{},stray:[],unknown:[]};return {key,u,b,r,done:!!a.res[key],missing:expected(key).filter(k=>!r.seen[k.h])}});
  const done=rows.filter(x=>x.done),missing=done.flatMap(x=>x.missing.map(k=>[k,x])),strays=done.flatMap(x=>x.r.stray.map(([h])=>[ALL.find(k=>k.h===h),x]).filter(y=>y[0])),unknown=done.flatMap(x=>x.r.unknown),skipped=rows.filter(x=>!x.done);
  const move=(k,x)=>'staff.html#item='+k.h+'&do=move&to='+x.u.code+'-'+x.b;
  app.innerHTML='<div class="scan-page audit-page"><a class="back" href="#audit">← Back to the audit</a><h1>Audit results</h1>'
    +'<p class="intro">'+done.length+' of '+rows.length+' shelves checked'+(skipped.length?' (skipped: '+skipped.map(x=>esc(unitName(x.u))+' '+x.b).join(', ')+')':'')+'.</p>'
    +'<h2>Not found ('+missing.length+')</h2>'+(missing.length?'<ul class="scan-list">'+missing.map(([k,x])=>'<li><a href="#i'+k.h+'">'+esc(k.n)+'</a><span>should be on '+esc(unitName(x.u))+', shelf '+x.b+'</span></li>').join('')+'</ul>':'<p>Everything was where it should be.</p>')
    +'<h2>On the wrong shelf ('+strays.length+')</h2>'+(strays.length?'<ul class="scan-list">'+strays.map(([k,x])=>'<li><span><strong>'+esc(k.n)+'</strong> was on '+esc(unitName(x.u))+', shelf '+x.b+'. The site says '+esc(whereOf(k))+'.</span><a href="'+move(k,x)+'">Move it here on the website</a></li>').join('')+'</ul>':'<p>Nothing.</p>')
    +(unknown.length?'<h2>Stickers the site doesn’t know ('+unknown.length+')</h2><p>'+unknown.map(esc).join(', ')+'</p>':'')
    +'<div class="audit-nav"><button type="button" id="aud-copy" class="button-secondary">Copy the results</button><button type="button" id="aud-end">End the audit</button></div></div>';
  document.getElementById('aud-copy').onclick=e=>{const t='Audit '+new Date(a.started).toLocaleString()+'\n'+done.length+' of '+rows.length+' shelves checked\n\nNot found:\n'+(missing.map(([k,x])=>'- '+k.n+' (should be on '+unitName(x.u)+', shelf '+x.b+')').join('\n')||'none')+'\n\nOn the wrong shelf:\n'+(strays.map(([k,x])=>'- '+k.n+': found on '+unitName(x.u)+', shelf '+x.b+'; site says '+whereOf(k)).join('\n')||'none')+(unknown.length?'\n\nUnknown stickers: '+unknown.join(', '):'');
    navigator.clipboard.writeText(t).then(()=>{e.target.textContent='Copied'}).catch(()=>{})};
  document.getElementById('aud-end').onclick=e=>{if(e.target.dataset.sure){auditPut(null);location.href='staff.html'}else{e.target.dataset.sure='1';e.target.textContent='Tap again to end it (copy the results first)'}};
}
// ---- saved things: a heart on each item, kept in folders (a project, a class) in this browser. No account: a folder's
// share link carries its items, so it opens on another phone or for a teammate.
const SAVE_KEY='rl-saved';
function savedGet(){try{const v=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');if(v&&Array.isArray(v.lists)&&v.lists.length){if(!Array.isArray(v.kits))v.kits=[];return v}}catch(e){}return {lists:[{id:'s',name:'Saved',items:[]}],kits:[]}}
function savedPut(v){try{localStorage.setItem(SAVE_KEY,JSON.stringify(v))}catch(e){}}
const savedIn=h=>savedGet().lists.filter(l=>l.items.includes(h));
function heartHtml(k){const on=savedIn(k.h).length>0,folders=savedIn(k.h).filter(l=>l.id!=='s');
  return '<div class="heart-row"><button type="button" class="heart" data-h="'+k.h+'" aria-pressed="'+on+'"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="'+(on?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>'+(on?'Saved':'Save')+'</span></button>'
    +(on?'<button type="button" class="folder-open" aria-expanded="false">'+(folders.length?'In '+esc(folders.map(l=>l.name).join(', ')):'Add to a folder')+'</button>':'')
    +'<div class="folder-menu" hidden></div></div>'}
function folderMenu(h){const v=savedGet();
  return v.lists.filter(l=>l.id!=='s').map(l=>'<button type="button" class="folder-pick" data-list="'+l.id+'" aria-pressed="'+l.items.includes(h)+'">'+esc(l.name)+'</button>').join('')
    +'<form class="new-folder"><input name="name" maxlength="40" placeholder="New folder name" aria-label="New folder name"><button type="submit">Add</button></form>'}
function cardPopHtml(h){const v=savedGet(),folders=v.lists.filter(l=>l.id!=='s');
  return '<span class="card-pop" role="group" aria-label="Add to a folder"><b>Saved</b>'+folders.map(l=>'<button type="button" class="card-pick" data-list="'+l.id+'" aria-pressed="'+l.items.includes(h)+'">'+esc(l.name)+'</button>').join('')+'<button type="button" class="card-newfolder">New folder</button></span>'}
const closePops=except=>document.querySelectorAll('.card-pop').forEach(p=>{if(p!==except)p.remove()});
document.addEventListener('click',e=>{
  const hb=e.target.closest('.card-heart'),pop=e.target.closest('.card-pop');
  if(!hb&&!pop){closePops();return}
  e.preventDefault();e.stopPropagation();
  if(hb){const h=hb.dataset.h,v=savedGet();
    if(hb.dataset.kind==='kit'){const on=v.kits.includes(h);v.kits=on?v.kits.filter(x=>x!==h):[h,...v.kits];savedPut(v);hb.outerHTML=cardHeartHtml(h,hb.getAttribute('aria-label').replace(/^(Saved: |Save )/,''),'kit');savedCount();return}
    const on=v.lists.some(l=>l.items.includes(h));
    if(on)v.lists.forEach(l=>{l.items=l.items.filter(x=>x!==h)});else v.lists[0].items.unshift(h);savedPut(v);savedCount();
    const photo=hb.parentElement,name=hb.getAttribute('aria-label').replace(/^(Saved: |Save )/,'');hb.outerHTML=cardHeartHtml(h,name);closePops();
    if(!on){photo.insertAdjacentHTML('beforeend',cardPopHtml(h));}
    return}
  const h=pop.parentElement.querySelector('.card-heart').dataset.h,pick=e.target.closest('.card-pick');
  if(pick){const v=savedGet(),l=v.lists.find(x=>x.id===pick.dataset.list);if(l){l.items=l.items.includes(h)?l.items.filter(x=>x!==h):[h,...l.items];savedPut(v);pick.setAttribute('aria-pressed',String(l.items.includes(h)))}return}
  if(e.target.closest('.card-newfolder')){e.target.closest('.card-newfolder').outerHTML='<span class="card-new"><input maxlength="40" placeholder="Folder name" aria-label="New folder name"><button type="button" class="card-new-go">Add</button></span>';pop.querySelector('.card-new input').focus();return}
  if(e.target.closest('.card-new-go'))cardNewFolder(pop,h);
},true);
function cardNewFolder(pop,h){const name=pop.querySelector('.card-new input').value.trim();if(!name)return;const v=savedGet();v.lists.push({id:Date.now().toString(36),name,items:[h]});savedPut(v);pop.outerHTML=cardPopHtml(h)}
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||!e.target.closest('.card-new'))return;e.preventDefault();const pop=e.target.closest('.card-pop');cardNewFolder(pop,pop.parentElement.querySelector('.card-heart').dataset.h)},true);
const redrawHeart=(row,h)=>{row.outerHTML=heartHtml(ALL.find(k=>k.h===h));savedCount()};
document.addEventListener('click',e=>{
  const b=e.target.closest('.heart');
  if(b){const h=b.dataset.h,v=savedGet(),on=v.lists.some(l=>l.items.includes(h));
    if(on)v.lists.forEach(l=>{l.items=l.items.filter(x=>x!==h)});else v.lists[0].items.unshift(h);savedPut(v);redrawHeart(b.closest('.heart-row'),h);return}
  const o=e.target.closest('.folder-open');
  if(o){const row=o.closest('.heart-row'),m=row.querySelector('.folder-menu'),h=row.querySelector('.heart').dataset.h,open=m.hidden;m.hidden=!open;o.setAttribute('aria-expanded',String(open));if(open){m.innerHTML=folderMenu(h);(m.querySelector('.folder-pick')||m.querySelector('input')).focus()}return}
  const f=e.target.closest('.folder-pick');
  if(f){const row=f.closest('.heart-row'),h=row.querySelector('.heart').dataset.h,v=savedGet(),l=v.lists.find(x=>x.id===f.dataset.list);if(!l)return;
    l.items=l.items.includes(h)?l.items.filter(x=>x!==h):[h,...l.items];savedPut(v);redrawHeart(row,h);return}
  document.querySelectorAll('.folder-menu:not([hidden])').forEach(m=>{if(!m.closest('.heart-row').contains(e.target)){m.hidden=true;m.closest('.heart-row').querySelector('.folder-open')?.setAttribute('aria-expanded','false')}});
});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;document.querySelectorAll('.folder-menu:not([hidden])').forEach(m=>{m.hidden=true;const o=m.closest('.heart-row').querySelector('.folder-open');if(o){o.setAttribute('aria-expanded','false');o.focus()}})});
document.addEventListener('submit',e=>{const f=e.target.closest('.new-folder');if(!f)return;e.preventDefault();const name=f.elements.name.value.trim();if(!name)return;const v=savedGet(),row=f.closest('.heart-row'),h=row&&row.querySelector('.heart').dataset.h;
  v.lists.push({id:Date.now().toString(36),name,items:h?[h]:[]});savedPut(v);if(row)redrawHeart(row,h);else{savedCount();route()}});
function savedCount(){const v=savedGet(),n=new Set(v.lists.flatMap(l=>l.items)).size+v.kits.length;document.querySelectorAll('a.nav-icon[href$="#saved"]').forEach(a=>{if(n)a.dataset.count=n;else delete a.dataset.count;a.setAttribute('aria-label','Saved items'+(n?' ('+n+')':''));a.dataset.tip='Saved items'+(n?' ('+n+')':'')})}
// what's already in hand, per folder, for today only: {item: how many grabbed}
const gotKey=id=>'rl-got-'+id+'-'+new Date().toDateString();
function gotGet(id){try{const g=JSON.parse(localStorage.getItem(gotKey(id))||'{}');return Array.isArray(g)?Object.fromEntries(g.map(h=>[h,99])):g}catch(e){return {}}}
function gotPut(id,g){try{localStorage.setItem(gotKey(id),JSON.stringify(g))}catch(e){}}
const needOf=(l,h)=>Math.max(1,(l.qty&&l.qty[h])||1);
// a folder's items, the way you'd walk the room: one heading per unit, top shelf first, the shelf number big.
// Each says how many to get; the circle counts up as you grab them, and finished ones drop to the end.
function savedGroups(l,items,shared,whereOf){
  const got=shared?{}:gotGet(l.id),order=new Map((ROOM.units||[]).map((u,i)=>[u.code==='DOO'?'UND':u.code,i]));
  const need=k=>needOf(l,k.h),have=k=>Math.min(got[k.h]||0,need(k)),done=k=>have(k)>=need(k);
  const unitOf=k=>ROOM.units.find(x=>x.code===k.u),shelf=k=>{const u=unitOf(k);return u?boardFor(u,k.s):0};
  const circle=k=>{const n=need(k),h=have(k);return '<button type="button" class="saved-got" data-h="'+k.h+'" aria-pressed="'+done(k)+'" aria-label="'+(done(k)?'Untick ':'Got one: ')+esc(k.n)+(n>1?', '+h+' of '+n:'')+'">'+(n>1&&!done(k)?'<span>'+h+'/'+n+'</span>':'')+'</button>'};
  const row=k=>'<li'+(done(k)?' class="got"':'')+'>'+(shared?'':circle(k))
    +'<a href="#i'+k.h+'" style="'+catStyle(k.c)+'"><span class="card-photo">'+thumbHtml(k)+'</span><span><strong>'+esc(k.n)+'</strong>'+(k.x===0?'<small>No longer in Lending</small>':!unitOf(k)?'<small>'+esc(whereOf(k))+'</small>':'<small>Shelf '+shelf(k)+(k.x>1?' · Lending has '+k.x:'')+'</small>')+(liveAvail()&&catalogId(k)?'<span class="card-avail" data-avail="'+catalogId(k)+'"></span>':'')+'</span>'+(shared?'':'')+'<b class="saved-need" aria-label="Get '+need(k)+'">× '+need(k)+'</b></a>'
    +(shared?'':'<div class="saved-edit"><div class="saved-qty"><button type="button" data-h="'+k.h+'" data-d="-1" aria-label="One fewer"'+(need(k)<=1?' disabled':'')+'>−</button><button type="button" data-h="'+k.h+'" data-d="1" aria-label="One more"'+(k.x&&need(k)>=k.x?' disabled':'')+'>+</button></div><button type="button" class="saved-drop" data-h="'+k.h+'" aria-label="Remove '+esc(k.n)+'">Remove</button></div>')+'</li>';
  const todo=items.filter(k=>!done(k)),fin=items.filter(done),groups=new Map();
  todo.slice().sort((a,b)=>(order.get(a.u==='DOO'?'UND':a.u)??999)-(order.get(b.u==='DOO'?'UND':b.u)??999)||shelf(b)-shelf(a)).forEach(k=>{const u=unitOf(k),name=u?(u.code==='UND'||u.code==='DOO'?'Under the Desk':u.name):'Elsewhere';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(k)});
  const total=items.reduce((t,k)=>t+need(k),0),gotN=items.reduce((t,k)=>t+have(k),0);
  return (shared?'':'<p class="saved-progress">'+(todo.length?'<strong>'+gotN+' of '+total+'</strong> grabbed. Tap the circle each time you take one.':'<strong>You’ve got everything.</strong> Take it all to the desk to check out.')+'</p>')
    +[...groups].map(([name,ks])=>'<h3 class="saved-unit">'+esc(name)+'</h3><ul class="saved-items">'+ks.map(row).join('')+'</ul>').join('')
    +(fin.length?'<h3 class="saved-unit">Got it ('+fin.length+')</h3><ul class="saved-items">'+fin.map(row).join('')+'</ul><button type="button" class="link-button saved-again">Untick everything</button>':'');
}
function savedView(arg){
  document.title='Saved items · IDeATe Lending';
  let shared=null;if(arg.startsWith('share=')){const [name,list]=decodeURIComponent(arg.slice(6)).split('|');shared={name:name||'Shared folder',items:(list||'').split(',').filter(h=>ALL.some(k=>k.h===h))}}
  const v=savedGet(),folderId=arg.startsWith('f=')?decodeURIComponent(arg.slice(2)):'';
  if(!shared&&!(folderId&&v.lists.some(l=>l.id===folderId))){savedHomeView(v);return}
  const lists=shared?[{id:'shared',name:shared.name,items:shared.items}]:v.lists.filter(l=>l.id===folderId);
  const total=new Set(lists.flatMap(l=>l.items)).size;
  const whereOf=k=>{const u=ROOM.units.find(x=>x.code===k.u);return u?(u.code==='UND'?'Under the Desk':u.name)+', shelf '+boardFor(u,k.s):k.w||'Ask at the desk'};
  app.innerHTML='<div class="saved-page saved-one"><a class="back" href="'+(shared?'./':'#saved')+'">← '+(shared?'Browse items':'Saved items')+'</a>'
    +(shared?'<h1>'+esc(shared.name)+'</h1><p class="intro">Someone shared this folder with you. Save it to keep it on this device.</p>':'')
    +(shared?'<button type="button" class="saved-keep">Save this folder</button>':'')
    +lists.map(l=>{const items=l.items.map(h=>ALL.find(k=>k.h===h)).filter(Boolean);
      return '<section class="saved-folder" data-list="'+l.id+'"><div class="saved-head"><h2>'+esc(l.name)+'</h2><span>'+items.length+(items.length===1?' item':' items')+'</span></div>'
        +(items.length?savedGroups(l,items,shared,whereOf):'<p class="saved-empty">Nothing in this folder yet.</p>')
        +(items.length?'<div class="saved-tools">'+(shared?'':'<button type="button" class="saved-share">Copy share link</button>')+'<button type="button" class="saved-light">Light their shelves at the console</button>'+(shared||l.id==='s'?'':'<button type="button" class="saved-rename">Rename</button><button type="button" class="saved-delete">Delete folder</button>')+'</div><div class="saved-code" hidden></div>':(shared||l.id==='s'?'':'<div class="saved-tools"><button type="button" class="saved-delete">Delete folder</button></div>'))+'</section>'}).join('')
    +'</div>';
  const listOf=el=>lists.find(l=>l.id===el.closest('.saved-folder').dataset.list);
  app.querySelectorAll('.saved-got').forEach(b=>b.onclick=()=>{const l=listOf(b),g=gotGet(l.id),h=b.dataset.h,n=needOf(l,h);g[h]=Math.min(g[h]||0,n)>=n?0:(g[h]||0)+1;gotPut(l.id,g);route()});
  app.querySelectorAll('.saved-again').forEach(b=>b.onclick=()=>{gotPut(listOf(b).id,{});route()});
  app.querySelectorAll('.saved-qty button').forEach(b=>b.onclick=()=>{const v=savedGet(),l=v.lists.find(x=>x.id===b.closest('.saved-folder').dataset.list),h=b.dataset.h;l.qty=l.qty||{};l.qty[h]=Math.max(1,needOf(l,h)+Number(b.dataset.d));if(l.qty[h]===1)delete l.qty[h];savedPut(v);route()});
  app.querySelectorAll('.saved-drop').forEach(b=>b.onclick=()=>{const v=savedGet(),l=v.lists.find(x=>x.id===b.closest('.saved-folder').dataset.list);l.items=l.items.filter(h=>h!==b.dataset.h);savedPut(v);savedCount();route()});
  app.querySelectorAll('.saved-share').forEach(b=>b.onclick=()=>{const l=listOf(b),url=location.href.split('#')[0]+'#saved-share='+encodeURIComponent(l.name+'|'+l.items.join(','));(navigator.share?navigator.share({title:l.name,url}).catch(()=>{}):navigator.clipboard.writeText(url).then(()=>{b.textContent='Link copied'}))});
  app.querySelectorAll('.saved-light').forEach(b=>b.onclick=()=>{const l=listOf(b),box=b.closest('.saved-folder').querySelector('.saved-code');box.hidden=!box.hidden;if(box.hidden)return;
    const hs=l.items.filter(h=>{const k=ALL.find(x=>x.h===h);return k&&k.in}).slice(0,8);loadQR().then(()=>{const q=qrcode(0,'M');q.addData('RL:KIT:'+hs.join(','));q.make();box.innerHTML='<div class="kit-qr">'+q.createSvgTag({cellSize:5,margin:4,scalable:true})+'</div><p>Hold this up to the scanner on the console in Lending and the shelf of each item lights up'+(l.items.length>8?' (the first 8)':'')+'.</p>'})});
  app.querySelectorAll('.saved-rename').forEach(b=>b.onclick=()=>{const sec=b.closest('.saved-folder'),h2=sec.querySelector('h2');h2.innerHTML='<form class="saved-rename-form"><input name="name" maxlength="40" value="'+esc(listOf(b).name)+'" aria-label="Folder name"><button type="submit">Save</button></form>';const f=h2.querySelector('form');f.elements.name.focus();
    f.onsubmit=e=>{e.preventDefault();const v=savedGet(),l=v.lists.find(x=>x.id===sec.dataset.list);if(f.elements.name.value.trim())l.name=f.elements.name.value.trim();savedPut(v);route()}});
  app.querySelectorAll('.saved-delete').forEach(b=>b.onclick=()=>{if(b.dataset.sure){const v=savedGet();v.lists=v.lists.filter(x=>x.id!==b.closest('.saved-folder').dataset.list);savedPut(v);savedCount();location.hash='saved'}else{b.dataset.sure='1';b.textContent='Tap again to delete'}});
  const keepBtn=app.querySelector('.saved-keep');if(keepBtn)keepBtn.onclick=()=>{const v=savedGet();v.lists.push({id:Date.now().toString(36),name:shared.name,items:shared.items});savedPut(v);savedCount();location.hash='saved'};
  if(liveAvail()&&window.RLAvail&&RLAvail.watch)RLAvail.watch(app);
}
// the saved page: each folder as a tile with a peek at what's in it (tap to open it), then saved bundles, then a new folder
function savedHomeView(v){
  const tile=l=>{const items=l.items.map(h=>ALL.find(k=>k.h===h)).filter(Boolean);
    return '<a class="folder-tile" href="#saved-f='+encodeURIComponent(l.id)+'"><span class="folder-peek">'+(items.length?items.slice(0,3).map(k=>'<span class="peek">'+thumbHtml(k)+'</span>').join(''):'<span class="folder-empty">Empty</span>')+'</span><strong>'+esc(l.name)+'</strong><small>'+items.length+(items.length===1?' item':' items')+'</small></a>'};
  const kits=v.kits.map(id=>KITS.find(x=>x.id===id)).filter(Boolean);
  app.innerHTML='<div class="saved-page"><a class="back" href="./">← Browse items</a><h1>Saved items</h1>'
    +'<p class="intro">Kept in this browser. Tap the heart on any item or bundle to save it, and open a folder to see what\u2019s inside.</p>'
    +'<div class="folder-tiles">'+v.lists.map(tile).join('')+'</div>'
    +'<form class="new-folder saved-new"><input name="name" maxlength="40" placeholder="New folder, like Thesis film" aria-label="New folder name"><button type="submit">Add folder</button></form>'
    +(kits.length?'<h2 class="saved-kits-head">Bundles</h2><div class="item-grid kit-directory">'+kits.map(x=>'<a class="item-card kit-card" href="#kit-'+esc(x.id)+'">'+cardHeartHtml(x.id,x.name,'kit')+'<div><strong>'+esc(x.name)+'</strong><span class="card-where">'+x.parts.length+' pieces</span></div><span class="arrow" aria-hidden="true">\u2197</span></a>').join('')+'</div>':'')
    +'</div>';
}
// ---- the site as an app on a phone's home screen (manifest.webmanifest + sw.js)
if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
let installAsk=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();installAsk=e;if(!location.hash)route()});
function installHtml(){
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;let off=false;try{off=localStorage.getItem('rl-install-off')==='1'}catch(e){}
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent),phone=matchMedia('(max-width: 780px)').matches;
  if(standalone||off||!phone||(!ios&&!installAsk))return '';
  return '<div class="install-bar"><img src="icon-192.png" alt="" width="44" height="44"><p><strong>Put Lending on your home screen</strong>'+(ios?'<span>Tap the Share button <svg viewBox="0 0 24 24" width="15" height="15" aria-label="Share"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>, then Add to Home Screen.</span>':'<span>It opens like an app, even on slow wifi.</span>')+'</p>'+(ios?'':'<button type="button" class="install-go">Add</button>')+'<button type="button" class="install-off" aria-label="No thanks">✕</button></div>'}
document.addEventListener('click',e=>{if(e.target.closest('.install-off')){try{localStorage.setItem('rl-install-off','1')}catch(x){}e.target.closest('.install-bar').remove()}
  if(e.target.closest('.install-go')&&installAsk){installAsk.prompt();installAsk.userChoice.finally(()=>{installAsk=null;document.querySelector('.install-bar')?.remove()})}});
window.lendingItems=()=>K||[];
let lokiScript;
function playLoki(o){
  const ready=window.LokiGame?Promise.resolve():(lokiScript||=loadScript('loki-game.js?v=fetch-board-1'));
  return ready.then(()=>LokiGame.open(o)).catch(()=>{
    lokiScript=null;
    document.getElementById('loki-load-status').textContent='Loki’s game couldn’t load. Try again.';
  });
}
document.addEventListener('click',e=>{
  const button=e.target.closest('.play-loki,.loki-board');
  if(!button)return;
  e.preventDefault();document.getElementById('loki-load-status').textContent='';
  playLoki({board:button.classList.contains('loki-board')});
});
window.playLoki=playLoki;
function route(){if(!DATA)return;savedCount();document.body.classList.remove('has-pdp-bar');app.style.removeProperty('--cat');app.style.removeProperty('--cat-ink');document.body.classList.remove('in-cat');document.body.style.removeProperty('--cat');document.body.style.removeProperty('--cat-ink');let hash=location.hash.slice(1);try{hash=decodeURIComponent(hash)}catch{}const query=new URLSearchParams(location.search).get('i');let k;
  if(/^i[0-9a-f]{6}$/.test(hash))k=ALL.find(x=>x.h===hash.slice(1));   // links carry the item's own code, so they keep working when the list changes
  else if(/^k\d+$/.test(hash))k=K[Number(hash.slice(1))];             // (old links by position still open)
  else if(query&&!hash)k=ALL.find(x=>x.h===query.toLowerCase());
  const navView = hash === 'room' ? hash : hash === 'kits' || hash.startsWith('kit-') ? 'kits' : !hash && !query ? 'home' : 'catalog';
  document.querySelectorAll('.header-nav [data-view]').forEach(link => {
    if (link.dataset.view === navView) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if(k&&k.x===0)goneView(k);else if(k)itemView(k,!!(query&&!hash));else if(hash==='room')roomView();else if(hash==='scan'||hash.startsWith('scan-'))scanView(hash.slice(5));else if(hash==='audit'||hash.startsWith('audit-'))auditView(hash.slice(6));else if(hash.startsWith('shelf-'))shelfView(hash.slice(6));else if(hash==='labels')labelsView();else if(hash==='saved'||hash.startsWith('saved-'))savedView(hash.slice(6));else if(hash==='rules')rulesView();else if(hash==='kits'||hash.startsWith('kit-'))kitsView(hash.slice(4));else if(hash.startsWith('t')){const [c,t]=hash.slice(1).split('/');listing(c,t)}else{listing();if(/^[ik][0-9a-f]+$/.test(hash)||(query&&!hash)){const lost=document.createElement('div');lost.className='lost-link';lost.innerHTML=pup('surprised')+'<p><strong>We couldn’t find that item.</strong> Search the catalog by name.</p>';app.insertBefore(lost,app.firstChild);app.querySelector('.pup-peek')?.remove()}}
  {const bar=auditBarHtml();if(bar&&!hash.startsWith('audit'))app.insertAdjacentHTML('afterbegin',bar)}   // audit mode is on: say so on every page
  // staff shortcuts at the top of the home, kits and room pages, on a signed-in device only
  if(!k&&staffSignedIn()){
    const kitId=hash.startsWith('kit-')?hash.slice(4):'';
    const strip=hash==='room'?staffStrip([['tool=shelf','Move a shelf'],['tool=add','Add an item'],['tool=lights','Wake-up lights']])
      :hash==='kits'?staffStrip([['kit=new','Add a new project bundle'],['tool=kits','Edit project bundles']])
      :kitId?staffStrip([['kit='+encodeURIComponent(kitId),'Edit this bundle'],['kit=new','Add a new project bundle']])
      :!hash&&!query?staffStrip([['tool=add','Add an item'],['tool=many','Move several items'],['tool=edit','Items with no photo'],['tool=sync','Sync website'],['log','Change history']]):'';
    if(strip)app.insertAdjacentHTML('afterbegin',strip);
  }
  window.scrollTo(0,0);
}
Promise.all([fetch('policy.json?v='+Date.now()).then(r=>r.ok?r.json():null).catch(()=>null),fetch('hours.json?v='+Math.floor(Date.now()/60000)).then(r=>r.ok?r.json():null).catch(()=>null)]).then(([p,h])=>{HOURS=h;if(p)POLICY={...POLICY,...p};if(hoursFresh()){const cal=calTerms(),reach=Object.keys(HOURS.days).sort().pop(),first=Object.keys(HOURS.days).sort()[0];for(const t of cal)if(t.fromCal){const was=(POLICY.terms||[]).find(x=>x.season===t.season&&x.start<=first&&x.end>=first);if(was)t.start=was.start}POLICY.terms=cal.concat((POLICY.terms||[]).filter(t=>t.end>reach&&!cal.some(c=>c.season===t.season&&c.year===Number(t.year||t.start.slice(0,4)))));POLICY.dueTime='18:00'}applyTerm()}).catch(()=>{}).then(()=>Promise.all([fetch('data.json?v='+Math.floor(Date.now()/60000)).then(r=>{if(!r.ok)throw Error('Inventory unavailable');return r.json()}),fetch('photos.json?v=lending-archive-7').then(r=>r.ok?r.json():{}).catch(()=>({})),fetch('room.json?v='+Math.floor(Date.now()/60000)).then(r=>r.ok?r.json():{units:[]}).catch(()=>({units:[]})),fetch('howto.json?v=20261116b').then(r=>r.ok?r.json():null).catch(()=>null),fetch('kits.json?v='+Date.now()).then(r=>r.ok?r.json():null).catch(()=>null),fetch('layout.json?v='+Date.now()).then(r=>r.ok?r.json():null).catch(()=>null),fetch('containers.json?v='+Math.floor(Date.now()/60000)).then(r=>r.ok?r.json():null).catch(()=>null)]).then(([data,photos,room,howto,kits,layout,bins])=>{if(bins&&Array.isArray(bins.containers))BINS=bins.containers;DATA=data;ALL=data.kinds;K=ALL.filter(k=>k.x!==0);   /* a count of 0 = taken out of Lending: only its own page still answers */
  if(kits&&Array.isArray(kits.kits)){const by=Object.fromEntries(ALL.map(k=>[k.n,k]));KITS=kits.kits.map(x=>({...x,parts:x.parts.map(p=>({...p,pick:p.pick.filter(n=>!by[n]||by[n].x!==0)}))}))}   /* a removed item drops out of its kits */
  PHOTO=photos;ROOM=room;if(layout&&layout.units){ROOM={...room,trueScale:true,desk:layout.desk,mannequin:layout.mannequin,units:room.units.map(u=>layout.units[u.code]?{...u,rect:layout.units[u.code]}:u)}}if(howto&&howto.guides&&howto.items)HOWTO=howto;route();addEventListener('hashchange',route)}).catch(()=>{app.innerHTML='<h1>Item guide unavailable</h1><p>Please try reloading this page.</p>'}));
