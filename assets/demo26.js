const values=[[224.48387, 190.35484, 180.9, 178.19355, 190.16667, 199.06452, 210.87097, 199.35714, 192.32258, 183.63333, 185.12903, 174.83333], [3427.80282, 3737.13924, 3755.13846, 3875.14085, 3764.69863, 2922.17568, 2868.89552], [104.69217, 104.46196, 95.41296, 94.51137, 99.16709, 104.21995, 110.40634, 106.09011, 97.95234, 95.70636, 93.80951, 93.69497], [44.55556, 24.0, 24.55556, 28.22222, 28.77778, 18.77778], [4.42618, 1.82913, 1.93767, 3.82538, 6.2366], [0.86247, 0.83839, 0.96385, 0.95285, 0.9698, 1.11191, 1.25343, 1.25253, 1.07891, 0.95107, 0.83066, 0.93412]];
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const cases=[
['healthcare','Healthcare and medical research','ICU capacity review','Which months exceed capacity?','Scale the historical workload and compare average occupied beds with a hypothetical bed count.',['Workload change','%',-20,30,1,0,10],['Bed capacity',' beds',160,320,5,210,245],months.slice(6).concat(months.slice(0,6)),'Occupied beds','months','SF Department of Public Health · 2020–21','San Francisco acute hospitals, July 2020 to June 2021. Monthly means of daily non-surge intensive care beds occupied by COVID-19 and other patients. Each mean is multiplied by the workload factor. Monthly averages hide daily peaks. For operational illustration only.','MedDataSets/covid19sf_hospital_df','See how workload changes the gap in beds.','Raise the bed count to test a different plan.','#007875'],
['transport','Transport and logistics','Bike fleet planning','Can the fleet cover daily demand?','Compare average rides by weekday with the number of rides your fleet could provide.',['Fleet size',' bikes',500,1800,25,900,1050],['Daily rides per bike','',1,7,0.5,3,4],'Mon Tue Wed Thu Fri Sat Sun'.split(' '),'Rides per day','weekdays','Capital Bikeshare · 2011–12','Mean rides by day of week across 500 sampled days in Washington, DC. Fleet size × rides per bike gives a hypothetical daily capacity. Assumes all bikes are available and ignores station imbalances. Source adapted from Fanaee-T and Gama, UCI Bike Sharing, via bayesrules.','bayesrules/bikes','Change fleet size to test daily ride capacity.','Now change the number of rides per bike.','#235ac5'],
['energy','Energy and infrastructure','Electricity demand','Which months exceed the target?','Test a demand reduction against a planning target. An index of 100 represents average daily demand in 2014.',['Demand reduction','%',0,25,1,0,8],['Planning target',' pts',80,125,1,100,103],months,'Demand index','months','AEMO · Victoria, Australia · 2014','Each monthly mean of daily electricity demand divided by the annual daily mean, multiplied by 100. The reduction applies uniformly to all months. The target is illustrative. This index cannot measure peak grid loads.','fpp2/elecdaily','Apply a uniform reduction to electricity use.','Compare the result with a new demand target.','#04745d'],
['manufacturing','Manufacturing','Loom downtime','What does a yarn break cost in time?','Compare two wool types at low, medium and high tension. Each bar estimates repair time per loom for a fixed length of yarn.',['Repair time',' min',1,10,0.5,5,3],['Downtime budget',' min',30,240,5,100,120],['A · L','A · M','A · H','B · L','B · M','B · H'],'Minutes per loom','settings','R datasets · warpbreaks · 54 looms','Mean breaks across nine looms per setting × assumed minutes per repair. Each loom processes a fixed length of yarn. A and B are wool types. L, M and H are tension levels. Assumes repairs stop the loom and do not overlap.','datasets/warpbreaks','Shorten the assumed repair time per break.','Check all six settings against a downtime budget.','#9c4a12'],
['maritime','Maritime','Fleet damage exposure','How does exposure scale with time?','Compare ship types at equal service time using historical damage rates and an adjustable review threshold.',['Service per type',' ship-months',100,3000,100,1000,1800],['Review threshold',' incidents',1,16,1,4,7],['Type A','Type B','Type C','Type D','Type E'],'Expected incidents','ship types','MASS · ships · 1960–79','For each ship type, total reported damage incidents divided by total months of service, multiplied by the selected service exposure. All construction and operating periods are pooled. Fractional results are historical rate equivalents, not predictions of modern vessel performance.','MASS/ships','Give each ship type the same service exposure.','Change the threshold for further review.','#00668f'],
['aerospace','Aerospace','Airline seat planning','Will there be enough seats in July?','Apply a historical seasonal pattern to a hypothetical airline and compare monthly demand with seat capacity.',['Average passengers / month','',5000,25000,500,12000,15500],['Monthly seat capacity','',8000,32000,500,14000,19000],months,'Passengers','months','Box and Jenkins · AirPassengers · 1949–60','Each calendar month’s mean international air passenger count divided by the overall mean of 144 observations. Multiply those seasonal factors by the selected passenger volume. The seat supply is constant. This is a historical illustration, not a current market forecast.','datasets/AirPassengers','Raise passenger volume while keeping seats fixed.','Adjust monthly seat supply to cover busy periods.','#594bb4']
];
const fmt=x=>Number(x.toFixed(1)).toLocaleString('en-US',{maximumFractionDigits:1});
function calc(i,a,b){
 const d=cases[i],v=values[i].map(x=>[x*(1+a/100),x,x*(1-a/100),x*a,x*a/1000,x*a][i]),limit=i===1?a*b:b;
 const peak=Math.max(...v),where=d[7][v.indexOf(peak)],count=v.filter(x=>x>limit+1e-7).length;
 const metrics=[['Highest · '+where,fmt(peak)],['Above limit',count+' / '+v.length],[peak>limit?'Largest gap':'Spare at peak',fmt(Math.abs(peak-limit))]];
 return {v,limit,peak,where,count,metrics}
}
function chart(i,a,b,w=960,h=390){
 const d=cases[i],{v,limit,peak}=calc(i,a,b),max=Math.max(peak,limit)*1.22,left=20,dx=(w-2*left)/v.length,bottom=h-55,Y=n=>bottom-(h-97)*n/max;
 let s='';
 for(let k=0;k<=4;k++)s+='<path d="M20 '+Y(k*max/4)+' H'+(w-20)+'" stroke="#dce6ee" stroke-width="1.5"/>';
 v.forEach((x,j)=>{let cx=left+dx*(j+.5),bw=dx*.6,y=Y(x),color=x>limit?'#d65827':d[15];s+='<rect x="'+(cx-bw/2)+'" y="'+y+'" width="'+bw+'" height="'+(bottom-y)+'" rx="5" fill="'+color+'"/>'+txt(cx,bottom+31,d[7][j],20,'#284561',550,'middle')});
 s+='<path d="M18 '+Y(limit)+' H'+(w-18)+'" stroke="#102e4a" stroke-width="3" stroke-dasharray="9 6"/>';
 v.forEach((x,j)=>{let cx=left+dx*(j+.5),y=Y(x)-12,t=fmt(x);s+='<rect x="'+(cx-t.length*5.9-3)+'" y="'+(y-18)+'" width="'+(t.length*11.8+6)+'" height="23" rx="4" fill="white"/>'+txt(cx,y,t,18,'#123652',700,'middle')});
 return s
}
function txt(x,y,str,size,color='#0b2e4b',weight=600,anchor='start'){return '<text x="'+x+'" y="'+y+'" font-family="Inter,Arial,sans-serif" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+str+'</text>'}
const el=id=>document.getElementById(id);
const idx=Number(el('lab').dataset.case),demo=cases[idx],fields=[el('first'),el('second')];
function refresh(){
 const [a,b]=fields.map(input=>Number(input.value)),o=calc(idx,a,b);
 fields.forEach((input,k)=>{const t=demo[k+5],display=fmt(Number(input.value))+t[1];el(input.id+'Value').textContent=display;input.setAttribute('aria-valuetext',display)});
 el('bars').innerHTML=chart(idx,a,b);
 el('target').textContent='Limit  '+fmt(o.limit);
 el('results').innerHTML=o.metrics.map(([title,value])=>'<div><small>'+title+'</small><b>'+value+'</b></div>').join('');
 el('summary').textContent=o.count+' of '+o.v.length+' '+demo[9]+' exceed the selected limit.';
 el('numbers').innerHTML=o.v.map((v,j)=>'<tr><th scope="row">'+demo[7][j]+'</th><td>'+fmt(v)+'</td><td>'+fmt(o.limit)+'</td><td>'+(v>o.limit?'Above':'Within')+'</td></tr>').join('');
}
fields.forEach(input=>input.oninput=refresh);
function setInputs(k){fields.forEach((input,j)=>input.value=demo[j+5][k]);refresh()}
el('reset').onclick=()=>setInputs(5);
el('compare').onclick=()=>setInputs(6);
el('save').onclick=()=>{
 const [a,b]=fields.map(input=>Number(input.value)),o=calc(idx,a,b);
 const rows=[['Group',demo[8],'Limit','Above limit',demo[5][0]+demo[5][1],demo[6][0]+demo[6][1],'Historical source','Scenario type'],...o.v.map((v,j)=>[demo[7][j],v.toFixed(4),o.limit,v>o.limit?'Yes':'No',a,b,demo[12],'Illustrative'])];
 const data=rows.map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'})),l=document.createElement('a');l.href=url;l.download='CiMNor-'+demo[0]+'-scenario.csv';l.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
};
refresh();
