// One independent computation per numeric question in the quant track, by id.
// Exact where possible; { value, error } means a seeded simulation.

import { F, sum, range, choose, product, dice, coins, permutations, subsets, deck, prob, mean, variance, covariance, solve, simulate, normalCdf, maximize, integrate, root, steps } from './lib.mjs';

export default {
  // quant-bet-odds
  'quant-bet-odds-q1': ()=>solve([[4]],[1])[0].times(100),
  'quant-bet-odds-q2': ()=>F(6,10).minus(F(4,10)),
  'quant-bet-odds-q3': ()=>F(1,2).plus(F(1,4)).plus(F(10,32)).minus(1).times(100),
  'quant-bet-odds-q4': ()=>F(21,10).times(100).minus(200),

  // quant-ce-tower
  'quant-ce-tower-q1': ()=>mean(range(1,6),n=>F(7,2).times(n)),
  'quant-ce-tower-q2': ()=>F(1,3).times(mean(range(1,6),x=>x)).plus(F(2,3).times(mean(range(1,20),x=>x))),
  'quant-ce-tower-q3': ()=>simulate(r=>r()*r(),{runs:1000000}),
  'quant-ce-tower-q4': ()=>F(1,2).times(5).plus(F(3,2)),

  // quant-cond-basics
  'quant-cond-basics-q1': ()=>prob(dice(2),d=>d.includes(3),([a,b])=>a+b===8),
  'quant-cond-basics-q2': ()=>prob(coins(3),c=>c.every(x=>x==='H'),c=>c.includes('H')),
  'quant-cond-basics-q3': ()=>F(20,100).over(F(30,100)),
  'quant-cond-basics-q4': ()=>prob(subsets(range(1,10),2),s=>s.every(x=>x<=4),([a,b])=>(a<=4)===(b<=4)),

  // quant-count-multiply
  'quant-count-multiply-q1': ()=>product(range(1,4),range(1,6),range(1,3)).length,
  'quant-count-multiply-q2': ()=>product(...Array(4).fill(range(0,9))).filter(p=>new Set(p).size===4).length,
  'quant-count-multiply-q3': ()=>coins(8).length,

  // quant-dist-binomial
  'quant-dist-binomial-q1': ()=>prob(coins(6),c=>c.filter(x=>x==='H').length===3),
  'quant-dist-binomial-q2': ()=>prob(dice(4),d=>d.filter(x=>x===6).length===1),
  'quant-dist-binomial-q3': ()=>Math.sqrt(Number(F(100).times(variance([0,1],x=>x)))),
  'quant-dist-binomial-q4': ()=>sum([4,5],k=>F(choose(5,k)).times(F(4,5).pow(k)).times(F(1,5).pow(5-k))),

  // quant-ev-basics
  'quant-ev-basics-q1': ()=>mean(range(1,6),x=>x===6?12:x===5?3:0),
  'quant-ev-basics-q2': ()=>mean(coins(2),c=>[0,1,5][c.filter(x=>x==='H').length]),
  'quant-ev-basics-q3': ()=>F(350,38).minus(F(370,38)),

  // quant-mc-basics
  'quant-mc-basics-q1': ()=>F(4,10).times(F(8,10)).plus(F(6,10).times(F(4,10))),
  'quant-mc-basics-q2': ()=>solve([[F(2,10)]],[1])[0],
  'quant-mc-basics-q3': ()=>new Set(['','H','HT','HTH']).size,
  'quant-mc-basics-q4': ()=>solve([[F(1,2),F(-1,2),0],[0,F(1,2),F(-1,2)],[F(-1,2),0,1]],[1,1,1])[0],

  // quant-mm-spread
  'quant-mm-spread-q1': ()=>F(1,2).times(102-100).plus(F(1,2).times(100-98)),
  'quant-mm-spread-q2': ()=>solve([[1]],[F(2,10).times(50)])[0],
  'quant-mm-spread-q3': ()=>F(6,10).over(F(6,10).plus(F(4,10))),

  // quant-opt-payoffs
  'quant-opt-payoffs-q1': ()=>Math.max(58-50,0)-3,
  'quant-opt-payoffs-q2': ()=>solve([[1,-1],[0,1]],[40-45,7])[0],
  'quant-opt-payoffs-q3': ()=>4-Math.max(80-70,0),
  'quant-opt-payoffs-q4': ()=>range(0,50).find(d=>Math.max(d,0)+Math.max(-d,0)-12>=0),

  // quant-prob-spaces
  'quant-prob-spaces-q1': ()=>prob(dice(2),([a,b])=>a+b===9),
  'quant-prob-spaces-q2': ()=>prob(coins(3),c=>c.filter(x=>x==='H').length===2),
  'quant-prob-spaces-q3': ()=>prob(dice(2),d=>Math.max(...d)===4),

  // quant-reg-line
  'quant-reg-line-q1': ()=>covariance([[0,1],[2,3],[4,8]],p=>p[0],p=>p[1]).over(variance([[0,1],[2,3],[4,8]],p=>p[0])),
  'quant-reg-line-q2': ()=>{const p=[[0,1],[2,3],[4,8]];const b=covariance(p,q=>q[0],q=>q[1]).over(variance(p,q=>q[0]));return mean(p,q=>q[1]).minus(b.times(mean(p,q=>q[0])))},
  'quant-reg-line-q3': ()=>F(6,10).times(F(30,20)),
  'quant-reg-line-q4': ()=>Math.sqrt(2*0.32),

  // quant-rv-basics
  'quant-rv-basics-q1': ()=>prob(dice(2),d=>Math.min(...d)>=3),
  'quant-rv-basics-q2': ()=>prob(dice(4),d=>d.includes(6)),
  'quant-rv-basics-q3': ()=>F(3,sum([1,2,3])),
  'quant-rv-basics-q4': ()=>prob(dice(2),([a,b])=>Math.abs(a-b)===2),

  // quant-set-counting
  'quant-set-counting-q1': ()=>range(100,999).filter(n=>[...`${n}`].every(c=>c%2)).length,
  'quant-set-counting-q2': ()=>permutations(range(1,7)).map(q=>q.slice(0,3).join()).filter((s,i,a)=>a.indexOf(s)===i).length,
  'quant-set-counting-q3': ()=>new Set(permutations([...'SUCCESS']).map(a=>a.join(''))).size,
  'quant-set-counting-q4': ()=>subsets(range(1,10),4).filter(s=>s.some(a=>a>6)).length,
  'quant-set-counting-q5': ()=>range(1,1000).filter(n=>n%2&&n%5).length,
  'quant-set-counting-q6': ()=>permutations(range(0,3)).length*2**4,
  'quant-set-counting-q7': ()=>subsets(range(1,10),3).filter(([a,b,c])=>b-a>1&&c-b>1).length,
  'quant-set-counting-q8': ()=>product(range(1,12),range(1,12),range(1,12)).filter(([a,b,c])=>a+b+c===12).length,
  'quant-set-counting-q9': ()=>permutations(range(1,5)).filter(a=>a.every((v,i)=>v!==i+1)).length,
  'quant-set-counting-q10': ()=>{const f=(a,b)=>b>a?0:a===0&&b===0?1:(a?f(a-1,b):0)+(b?f(a,b-1):0);return f(6,6)},

  // quant-set-spread
  'quant-set-spread-q1': ()=>variance([0,0,0,8],a=>a),
  'quant-set-spread-q2': ()=>variance(dice(3),d=>d.reduce((a,b)=>a+b)),
  'quant-set-spread-q3': ()=>F(4*5).plus(9*2),
  'quant-set-spread-q4': ()=>variance(range(1,6),a=>2*a).minus(variance(dice(2),([a,b])=>a+b)),
  'quant-set-spread-q5': ()=>prob(coins(8),c=>c.filter(a=>a==='H').length>=6),
  'quant-set-spread-q6': ()=>1-Math.exp(-1),
  'quant-set-spread-q7': ()=>solve([[F(2,6),F(-2,6)],[0,F(1,6)]],[1,1])[0],
  'quant-set-spread-q8': ()=>(1-normalCdf(1))/0.5,
  'quant-set-spread-q9': ()=>covariance(permutations(['r','b1','b2','b3']),a=>a[0]==='r'?1:0,a=>a[1]==='r'?1:0),
  'quant-set-spread-q10': ()=>simulate(r=>(r()-0.5)**2,{runs:1000000}),

  // quant-stat-lln-clt
  'quant-stat-lln-clt-q1': ()=>12/Math.sqrt(144),
  'quant-stat-lln-clt-q2': ()=>100*(0.6/0.2)**2,
  'quant-stat-lln-clt-q3': ()=>100*normalCdf(-1),

  // quant-var-basics
  'quant-var-basics-q1': ()=>Math.sqrt(Number(variance([0,20],x=>x))),
  'quant-var-basics-q2': ()=>variance([-2,2],x=>3*x+7),
  'quant-var-basics-q3': ()=>variance(range(1,4),x=>x),
  'quant-var-basics-q4': ()=>Math.sqrt(Number(variance([100,0,0,0,0],x=>x))),

  // quant-bet-kelly
  'quant-bet-kelly-q1': ()=>Number((100*maximize(f=>0.55*Math.log(1+f)+0.45*Math.log(1-f),0,0.9).x).toFixed(2)),
  'quant-bet-kelly-q2': ()=>100*maximize(f=>0.3*Math.log(1+3*f)+0.7*Math.log(1-f),0,0.9).x,
  'quant-bet-kelly-q3': ()=>F(100).times(F(3,2)).times(F(1,2)),

  // quant-ce-first-step
  'quant-ce-first-step-q1': ()=>solve([[F(1,2)]],[1])[0],
  'quant-ce-first-step-q2': ()=>solve([[F(1,2),F(-1,2)],[0,F(1,2)]],[1,1])[0],
  'quant-ce-first-step-q3': ()=>solve([[F(1,2),F(-1,2),0],[F(-1,2),1,F(-1,2)],[F(-1,2),0,1]],[1,1,1])[0],
  'quant-ce-first-step-q4': ()=>solve([[F(1,6)]],[F(7,2)])[0],

  // quant-cond-trees
  'quant-cond-trees-q1': ()=>F(7,10).times(1).plus(F(3,10).times(4)),
  'quant-cond-trees-q2': ()=>sum(range(1,6),k=>F(1,6).times(prob(coins(k),c=>!c.includes('H')))),
  'quant-cond-trees-q3': ()=>F(1,2).times(prob(coins(2),c=>!c.includes('T'))).plus(F(1,2)),

  // quant-count-orders
  'quant-count-orders-q1': ()=>permutations(range(1,6)).length,
  'quant-count-orders-q2': ()=>new Set(permutations([...'BANANA']).map(p=>p.join(''))).size,
  'quant-count-orders-q3': ()=>{const seen=new Set();for(const p of permutations(range(0,5))){const i=p.indexOf(0);seen.add([...p.slice(i),...p.slice(0,i)].join())}return seen.size},
  'quant-count-orders-q4': ()=>permutations([...'ABCDE']).filter(p=>Math.abs(p.indexOf('A')-p.indexOf('B'))===1).length,

  // quant-dist-geometric
  'quant-dist-geometric-q1': ()=>F(1).over(prob(dice(2),([a,b])=>a===6&&b===6)),
  'quant-dist-geometric-q2': ()=>prob(coins(4),c=>c.join('')==='TTTH'),
  'quant-dist-geometric-q3': ()=>sum(range(1,4),k=>F(4,k)),

  // quant-ev-linearity
  'quant-ev-linearity-q1': ()=>mean(dice(4),d=>d.reduce((a,b)=>a+b)),
  'quant-ev-linearity-q2': ()=>sum(range(0,13),h=>F(choose(13,h)*choose(39,13-h),choose(52,13)).times(h)),
  'quant-ev-linearity-q3': ()=>mean(range(1,6),x=>x*x),
  'quant-ev-linearity-q4': ()=>mean(dice(2),d=>Math.max(...d)).plus(mean(dice(2),d=>Math.min(...d))),

  // quant-mc-ruin
  'quant-mc-ruin-q1': ()=>{const n=15;const A=range(1,n).map(i=>range(1,n).map(j=>i===j?1:Math.abs(i-j)===1?F(-1,2):0));return solve(A,range(1,n).map(i=>i===n?F(1,2):0))[3]},
  'quant-mc-ruin-q2': ()=>{const n=15;const A=range(1,n).map(i=>range(1,n).map(j=>i===j?1:Math.abs(i-j)===1?F(-1,2):0));return solve(A,range(1,n).map(()=>1))[3]},
  'quant-mc-ruin-q3': ()=>solve([[1,F(-2,3)],[F(-1,3),1]],[0,F(2,3)])[0],
  'quant-mc-ruin-q4': ()=>prob(coins(6),c=>c.filter(x=>x==='H').length===3),

  // quant-mm-inventory
  'quant-mm-inventory-q1': ()=>F(2*60-3*55).plus(1*58),
  'quant-mm-inventory-q2': ()=>4*105-4*112,

  // quant-opt-pricing
  'quant-opt-pricing-q1': ()=>{const [d,b]=solve([[60,1],[45,1]],[10,0]);return d.times(50).plus(b)},
  'quant-opt-pricing-q2': ()=>solve([[60,1],[45,1]],[10,0])[0],
  'quant-opt-pricing-q3': ()=>{const [d,b]=solve([[60,1],[45,1]],[0,5]);return d.times(50).plus(b)},
  'quant-opt-pricing-q4': ()=>{const v=0.2*0.5;return 100*(2*normalCdf(v/2)-1)},

  // quant-prob-complement
  'quant-prob-complement-q1': ()=>prob(dice(3),d=>d.includes(6)),
  'quant-prob-complement-q2': ()=>prob(coins(5),c=>c.includes('T')),
  'quant-prob-complement-q3': ()=>1-0.98**30,
  'quant-prob-complement-q4': ()=>prob(product(range(1,10),range(1,10)),([a,b])=>a!==b),

  // quant-reg-quality
  'quant-reg-quality-q1': ()=>F(2,10).pow(2).times(100),
  'quant-reg-quality-q2': ()=>Math.sqrt(1-0.75),
  'quant-reg-quality-q3': ()=>F(8,10).over(F(5,10)),

  // quant-rv-joint
  'quant-rv-joint-q1': ()=>F(1,10).over(F(4,10)),
  'quant-rv-joint-q2': ()=>F(3,10).plus(F(4,10)),
  'quant-rv-joint-q3': ()=>prob(product(range(1,4),range(1,6)),([x,y])=>x>y),
  'quant-rv-joint-q4': ()=>prob(dice(3),d=>d.reduce((a,b)=>a+b)===5),

  // quant-set-continuous
  'quant-set-continuous-q1': ()=>F(2,10),
  'quant-set-continuous-q2': ()=>simulate(r=>{const a=r(),b=r();return Math.max(a,b)>2*Math.min(a,b)},{runs:1000000}),
  'quant-set-continuous-q3': ()=>simulate(r=>{const [a,b]=[r(),r()].sort((u,v)=>u-v);return Math.max(a,b-a,1-b)<0.5},{runs:1000000}),
  'quant-set-continuous-q4': ()=>simulate(r=>{const a=r(),b=r();return b>a?b-a<=1/6:a-b<=1/3},{runs:1000000}),
  'quant-set-continuous-q5': ()=>simulate(r=>{const a=[r(),r(),r()].sort((u,v)=>u-v);return Math.max(a[1]-a[0],a[2]-a[1],1-a[2]+a[0])>=0.5},{runs:1000000}),
  'quant-set-continuous-q6': ()=>simulate(r=>Math.abs(r()-r()),{runs:1000000}),
  'quant-set-continuous-q7': ()=>prob(permutations(range(1,4)),a=>a[0]===4&&a[1]===1),
  'quant-set-continuous-q8': ()=>F(1,3).over(F(2,3)),
  'quant-set-continuous-q9': ()=>simulate(r=>{let a,b;do{a=2*r()-1;b=2*r()-1}while(a*a+b*b>1);return Math.sqrt(a*a+b*b)},{runs:600000}),
  'quant-set-continuous-q10': ()=>simulate(r=>10*r()<15*r(),{runs:1000000}),

  // quant-set-dice
  'quant-set-dice-q1': ()=>prob(dice(2),([a,b])=>a*b%2===0),
  'quant-set-dice-q2': ()=>prob(dice(3),d=>new Set(d).size===3),
  'quant-set-dice-q3': ()=>prob(coins(5),c=>c.filter(a=>a==='H').length>=3),
  'quant-set-dice-q4': ()=>prob(dice(2),d=>d.includes(6)||d[0]+d[1]===7),
  'quant-set-dice-q5': ()=>prob(coins(4),c=>c.join('').includes('HH')),
  'quant-set-dice-q6': ()=>prob(dice(3),([a,b,c])=>a>Math.max(b,c)),
  'quant-set-dice-q7': ()=>solve([[F(3,4)]],[F(1,2)])[0],
  'quant-set-dice-q8': ()=>solve([[F(2,6)]],[F(1,6)])[0],
  'quant-set-dice-q9': ()=>prob(coins(10),c=>c.slice(0,5).filter(a=>a==='H').length===c.slice(5).filter(a=>a==='H').length),
  'quant-set-dice-q10': ()=>prob(coins(9),c=>c.slice(0,5).filter(a=>a==='H').length>c.slice(5).filter(a=>a==='H').length),

  // quant-stat-intervals
  'quant-stat-intervals-q1': ()=>Math.sqrt(0.54*0.46/1000),
  'quant-stat-intervals-q2': ()=>2-1.96*0.5,
  'quant-stat-intervals-q3': ()=>1/0.02**2,

  // quant-var-sums
  'quant-var-sums-q1': ()=>variance(dice(2),([a,b])=>a+b),
  'quant-var-sums-q2': ()=>variance(dice(2),([a,b])=>a-b),
  'quant-var-sums-q3': ()=>200*Math.sqrt(25),
  'quant-var-sums-q4': ()=>range(1,2000).find(n=>2*n>=40*Math.sqrt(n)-1e-9),

  // quant-ce-stopping
  'quant-ce-stopping-q1': ()=>{const v=(r,b)=>{if(r===0)return F(0);const go=F(r,r+b).times(F(1).plus(v(r-1,b))).plus(b?F(b,r+b).times(F(-1).plus(v(r,b-1))):0);return Number(go)>0?go:F(0)};return v(1,1)},
  'quant-ce-stopping-q2': ()=>{const v=(r,b)=>{if(r===0)return F(0);const go=F(r,r+b).times(F(1).plus(v(r-1,b))).plus(b?F(b,r+b).times(F(-1).plus(v(r,b-1))):0);return Number(go)>0?go:F(0)};return v(3,3)},
  'quant-ce-stopping-q3': ()=>mean(range(1,10),x=>x>5.5?x:F(11,2)),

  // quant-cond-bayes
  'quant-cond-bayes-q1': ()=>F(95,10000).over(F(95,10000).plus(F(297,10000))).times(100),
  'quant-cond-bayes-q2': ()=>F(1,10).over(F(1,10).plus(F(9,10).times(prob(coins(3),c=>!c.includes('T'))))),
  'quant-cond-bayes-q3': ()=>F(1,3).over(F(1,3).plus(F(1,6))),

  // quant-count-choose
  'quant-count-choose-q1': ()=>subsets(range(1,10),3).length,
  'quant-count-choose-q2': ()=>subsets(range(1,12),2).length,
  'quant-count-choose-q3': ()=>subsets(range(1,9),4).filter(s=>s.filter(x=>x<=5).length===2).length,
  'quant-count-choose-q4': ()=>coins(7).filter(p=>p.filter(x=>x==='H').length===3).length,

  // quant-dist-poisson
  'quant-dist-poisson-q1': ()=>Math.exp(-2),
  'quant-dist-poisson-q2': ()=>Math.exp(-2)*4/2,
  'quant-dist-poisson-q3': ()=>Math.exp(-5),

  // quant-ev-indicators
  'quant-ev-indicators-q1': ()=>sum(range(1,10),()=>F(1,10)),
  'quant-ev-indicators-q2': ()=>F(11).times(prob(dice(2),([a,b])=>a===b)),
  'quant-ev-indicators-q3': ()=>mean(permutations(range(1,5)),p=>range(0,3).filter(i=>p[i+1]>p[i]).length),
  'quant-ev-indicators-q4': ()=>mean(dice(6),d=>6-new Set(d).size),

  // quant-mc-stationary
  'quant-mc-stationary-q1': ()=>solve([[F(1,10),F(-1,2)],[1,1]],[0,1])[0],
  'quant-mc-stationary-q2': ()=>F(1).over(F(1,4)),
  'quant-mc-stationary-q3': ()=>solve([[1,F(-1,2),F(-1,3),0],[F(-1,2),1,F(-1,3),0],[0,0,F(-1,3),1],[1,1,1,1]],[0,0,0,1])[2],
  'quant-mc-stationary-q4': ()=>{let m=0;for(const x of range(0,7))for(const y of range(0,7))for(const [a,b] of [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]])if(x+a>=0&&x+a<8&&y+b>=0&&y+b<8)m++;return F(m,64)},

  // quant-prob-independence
  'quant-prob-independence-q1': ()=>prob(deck(),c=>c.suit===0||c.rank===13),
  'quant-prob-independence-q3': ()=>F(1,10).times(F(8,10)).plus(F(9,10).times(F(2,10))),

  // quant-reg-overfit
  'quant-reg-overfit-q1': ()=>{const A=range(1,8).map(x=>range(0,7).map(k=>x**k));const y=[3,1,4,1,5,9,2,6];const c=solve(A,y);const err=sum(A,(row,i)=>sum(row,(a,j)=>c[j].times(a)).minus(y[i]).pow(2));return F(1).minus(err.over(sum(y,v=>F(v).minus(mean(y,z=>z)).pow(2))))},
  'quant-reg-overfit-q2': ()=>1/Math.sqrt(4),

  // quant-rv-continuous
  'quant-rv-continuous-q1': ()=>F(5,20),
  'quant-rv-continuous-q2': ()=>simulate(r=>Math.abs(r()-r())<=1/6,{runs:1000000}),
  'quant-rv-continuous-q3': ()=>simulate(r=>r()+r()<0.5,{runs:1000000}),
  'quant-rv-continuous-q4': ()=>prob(permutations(['x','y','z']),p=>p[2]==='x'),

  // quant-set-cards
  'quant-set-cards-q1': ()=>prob(subsets(deck(),2),([a,b])=>a.suit===b.suit),
  'quant-set-cards-q2': ()=>prob(subsets(deck(),2),s=>s.every(c=>c.suit<2)),
  'quant-set-cards-q3': ()=>prob(subsets([1,1,1,1,2,2,2,3,3],3),s=>new Set(s).size===3),
  'quant-set-cards-q4': ()=>prob(permutations(range(1,5)),a=>a[2]===1),
  'quant-set-cards-q5': ()=>prob(permutations(['A','K','q']),a=>a.indexOf('A')<a.indexOf('K')),
  'quant-set-cards-q6': ()=>prob(subsets(range(1,8),4),s=>s.join()==='1,2,3,4'),
  'quant-set-cards-q7': ()=>prob(subsets(range(1,6),3),s=>s.join()==='1,3,5'||s.join()==='2,4,6'),
  'quant-set-cards-q8': ()=>F(13n*choose(4,3)*12n*choose(4,2),choose(52,5)),
  'quant-set-cards-q9': ()=>sum(range(1,49),k=>F(choose(52-k,3),choose(52,4)).times(k)),
  'quant-set-cards-q10': ()=>prob(range(1,11),k=>k%2===1),

  // quant-set-games
  'quant-set-games-q1': ()=>mean(range(1,6),a=>a>2.5?a:F(5,2)),
  'quant-set-games-q2': ()=>mean(range(1,6),a=>a>3?a:F(7,2)).times(2),
  'quant-set-games-q3': ()=>{const v=(h,n)=>{const stop=n?F(12*h,n):null;if(n===3)return stop;const go=v(h+1,n+1).plus(v(h,n+1)).over(2);return stop&&Number(stop)>=Number(go)?stop:go};return v(0,0)},
  'quant-set-games-q4': ()=>{const lose=new Set();for(let left=0;left<=21;left++){const moves=[1,2,3].filter(m=>m<=left);if(left===0)continue;if(!moves.some(m=>left-m>0&&lose.has(left-m)))lose.add(left)}return range(1,20).find(n=>lose.has(21-n)&&n>1)},
  'quant-set-games-q5': ()=>{const v=(won,r)=>{const go=r?F(r,r+1).times(v(won+1,r-1)):F(0);return Number(go)>won?go:F(won)};return v(0,3)},
  'quant-set-games-q6': ()=>F(3,2).pow(3),
  'quant-set-games-q7': ()=>prob(dice(2),([a,b])=>a>b),
  'quant-set-games-q8': ()=>mean(range(1,6),a=>a-1>2.5?F(a-1,6):F(5,12)),
  'quant-set-games-q9': ()=>{let v=F(7,2);for(let k=0;k<3;k++){const w=v;v=mean(range(1,6),a=>a>Number(w)?a:w)}return v},
  'quant-set-games-q10': ()=>{const v=(r,b)=>{if(r+b===0)return F(0);const n=r+b;let t=F(Math.max(r,b),n);if(r)t=t.plus(F(r,n).times(v(r-1,b)));if(b)t=t.plus(F(b,n).times(v(r,b-1)));return t};return v(2,1)},

  // quant-stat-tests
  'quant-stat-tests-q1': ()=>(230-200)/Math.sqrt(100),
  'quant-stat-tests-q2': ()=>prob(coins(5),c=>new Set(c).size===1),

  // quant-var-covariance
  'quant-var-covariance-q1': ()=>F(9).plus(16).plus(F(2).times(F(1,2)).times(12)),
  'quant-var-covariance-q2': ()=>covariance(dice(2),d=>d[0],d=>d[0]+d[1]),
  'quant-var-covariance-q3': ()=>Number(covariance(dice(2),d=>d[0],d=>d[0]+d[1]))/Math.sqrt(Number(variance(dice(2),d=>d[0]))*Number(variance(dice(2),d=>d[0]+d[1]))),
  'quant-var-covariance-q4': ()=>Math.sqrt(0.25*100+0.25*100-2*0.25*100),

  // quant-cond-traps
  'quant-cond-traps-q1': ()=>{let w=F(0);for(const prize of [0,1,2]){const opens=[1,2].filter(d=>d!==prize);for(const o of opens){const other=[1,2].find(d=>d!==o);if(other===prize)w=w.plus(F(1,3*opens.length))}}return w},
  'quant-cond-traps-q2': ()=>prob(range(0,4),p=>p!==0),
  'quant-cond-traps-q3': ()=>prob(coins(3),c=>c.every(x=>x==='H'),c=>c.includes('H')),
  'quant-cond-traps-q4': ()=>prob(['RR','BB','RB'].flatMap(c=>[[c[0],c[1]],[c[1],c[0]]]),([,b])=>b==='R',([a])=>a==='R'),

  // quant-count-overlap
  'quant-count-overlap-q1': ()=>range(1,60).filter(x=>x%3===0||x%4===0).length,
  'quant-count-overlap-q2': ()=>product(...Array(4).fill(range(0,6))).filter(p=>p.reduce((a,b)=>a+b)===6).length,
  'quant-count-overlap-q3': ()=>product(...Array(4).fill(range(1,6))).filter(p=>p.reduce((a,b)=>a+b)===6).length,
  'quant-count-overlap-q4': ()=>product(...Array(4).fill(range(0,9))).filter(p=>p.includes(7)).length,

  // quant-dist-normal
  'quant-dist-normal-q1': ()=>100*(normalCdf(1)-normalCdf(-1)),
  'quant-dist-normal-q2': ()=>100*(1-normalCdf(2)),
  'quant-dist-normal-q3': ()=>(480-450)/Math.sqrt(Number(F(900).times(variance([0,1],x=>x)))),
  'quant-dist-normal-q4': ()=>Math.sqrt(9+16),

  // quant-ev-stop
  'quant-ev-stop-q1': ()=>mean(range(1,8),x=>x>4.5?x:F(9,2)),
  'quant-ev-stop-q2': ()=>F(4,6).times(F(3,6)),
  'quant-ev-stop-q3': ()=>solve([[F(1,6)]],[F(15,6)])[0],

  // quant-prob-cards
  'quant-prob-cards-q1': ()=>prob(subsets(deck(),2),([a,b])=>a.rank===b.rank),
  'quant-prob-cards-q2': ()=>sum(range(0,9),h=>F(choose(13,h)*choose(39,9-h),choose(52,9)).times(F(13-h,43))),
  'quant-prob-cards-q3': ()=>prob(subsets(range(1,8),2),s=>s.every(x=>x<=5)),
  'quant-prob-cards-q4': ()=>F(choose(13,5)*4n**5n,choose(52,5)),

  // quant-set-bayes
  'quant-set-bayes-q1': ()=>prob(dice(2),([a,b])=>a===6&&b===6,d=>d.includes(6)),
  'quant-set-bayes-q2': ()=>prob(deck(),c=>c.rank===13,c=>c.rank>10),
  'quant-set-bayes-q3': ()=>F(4*5,1000).over(F(6*2,1000).plus(F(4*5,1000))),
  'quant-set-bayes-q4': ()=>F(1,100).over(F(1,100).plus(F(99,100).times(F(1,2).pow(7)))),
  'quant-set-bayes-q5': ()=>F(12,100).over(F(12,100).plus(F(17,100))),
  'quant-set-bayes-q6': ()=>F(18,100).over(F(18,100).plus(F(20,100))),
  'quant-set-bayes-q7': ()=>prob([['G','G'],['G','G'],['S','S'],['S','S'],['G','S'],['S','G']],([,b])=>b==='G',([a])=>a==='G'),
  'quant-set-bayes-q8': ()=>F(1,3).times(F(1,2)).over(F(1,3).times(F(1,2)).plus(F(1,3))),
  'quant-set-bayes-q9': ()=>F(1,2).over(F(1,2).plus(F(1,4))),
  'quant-set-bayes-q10': ()=>{const q=[F(1,4),F(1,2),F(3,4)];return sum(q,a=>a.pow(2)).over(sum(q))},

  // quant-set-walks
  'quant-set-walks-q1': ()=>{const n=9;return solve(range(1,n).map(i=>range(1,n).map(j=>i===j?1:Math.abs(i-j)===1?F(-1,2):0)),range(1,n).map(()=>1))[2]},
  'quant-set-walks-q2': ()=>{const s=range(-2,1);return solve(s.map(i=>s.map(j=>i===j?1:Math.abs(i-j)===1?F(-1,2):0)),s.map(i=>i===1?F(1,2):0))[2]},
  'quant-set-walks-q3': ()=>solve([[F(1,2),F(-1,2),0],[F(-1,2),1,F(-1,2)],[0,0,F(1,2)]],[1,1,1])[0],
  'quant-set-walks-q4': ()=>solve([[F(1),F(-1,2),F(-1,2)],[0,1,F(-1,2)],[0,0,1]],[0,F(1,2),0])[0],
  'quant-set-walks-q5': ()=>solve([[1,-1,0],[F(-1,3),1,F(-2,3)],[0,F(-2,3),1]],[1,1,1])[0],
  'quant-set-walks-q6': ()=>solve([[1,F(-1,2)],[-1,1]],[1,1])[0].plus(1),
  'quant-set-walks-q7': ()=>solve([[1,F(-1,2),F(-1,2)],[F(-1,2),1,0],[-1,0,1]],[1,1,1])[0],
  'quant-set-walks-q8': ()=>solve([[F(52,100)]],[F(36,100)])[0],
  'quant-set-walks-q9': ()=>solve([[F(1,10),F(-3,10)],[1,1]],[0,1])[0],
  'quant-set-walks-q10': ()=>solve([[1,F(-1,3),0],[F(-2,3),1,F(-1,3)],[0,F(-2,3),1]],[0,0,F(1,3)])[1],

  // quant-stat-biases
  'quant-stat-biases-q1': ()=>100*(1-0.95**10),
  'quant-stat-biases-q2': ()=>F(4096).times(prob(coins(10),c=>!c.includes('T'))),

  // quant-set-ev1
  'quant-set-ev1-q1': ()=>F(1000,500).plus(F(10,20)),
  'quant-set-ev1-q2': ()=>mean(dice(2),([a,b])=>Math.abs(a-b)),
  'quant-set-ev1-q3': ()=>mean(dice(2),d=>Math.max(...d)),
  'quant-set-ev1-q4': ()=>mean(subsets(range(1,10),3),s=>s[2]),
  'quant-set-ev1-q5': ()=>simulate(r=>Math.min(r(),r(),r()),{runs:1000000}),
  'quant-set-ev1-q6': ()=>solve([[F(5,6)]],[F(7,2)])[0],
  'quant-set-ev1-q7': ()=>solve([[F(1,2)]],[F(1,2)])[0].minus(1),
  'quant-set-ev1-q8': ()=>mean(permutations([10,20,60]),([own,shown,rest])=>shown>(own+rest)/2?shown:F(own+rest,2)),
  'quant-set-ev1-q9': ()=>mean(subsets(range(1,5),3),s=>s[0]),
  'quant-set-ev1-q10': ()=>mean(dice(2),([a,b])=>a*b),

  // quant-set-stats
  'quant-set-stats-q1': ()=>16/Math.sqrt(64),
  'quant-set-stats-q2': ()=>100*Math.sqrt(0.25/400),
  'quant-set-stats-q3': ()=>(850-800)/Math.sqrt(400),
  'quant-set-stats-q4': ()=>100*(1-normalCdf(2)),
  'quant-set-stats-q5': ()=>Math.sqrt(2*(10/Math.sqrt(100))**2),
  'quant-set-stats-q6': ()=>covariance([[1,2],[2,2],[3,5]],q=>q[0],q=>q[1]).over(variance([[1,2],[2,2],[3,5]],q=>q[0])),
  'quant-set-stats-q7': ()=>100*(1-0.99**100),
  'quant-set-stats-q8': ()=>(1/256)/(1/Math.sqrt(256)),
  'quant-set-stats-q9': ()=>F(36).over(F(36).plus(28)),
  'quant-set-stats-q10': ()=>F(6,10).times(2),

  // quant-set-ev2
  'quant-set-ev2-q1': ()=>sum(range(1,20),()=>F(1,10)),
  'quant-set-ev2-q2': ()=>F(choose(30,2),365),
  'quant-set-ev2-q3': ()=>mean(coins(10),c=>1+range(1,9).filter(i=>c[i]!==c[i-1]).length),
  'quant-set-ev2-q4': ()=>mean(subsets(range(0,9),5),w=>range(0,9).filter(i=>w.includes((i+1)%10)&&w.includes((i+9)%10)).length),
  'quant-set-ev2-q5': ()=>F(51).times(F(4,52)).times(F(3,51)),
  'quant-set-ev2-q6': ()=>F(8).times(8).times(F(1,8)).times(F(7,8).pow(7)),
  'quant-set-ev2-q7': ()=>mean(permutations(range(1,6)),a=>a.filter((v,i)=>a.slice(0,i).every(u=>u<v)).length),
  'quant-set-ev2-q8': ()=>F(10).times(F(choose(18,6),choose(20,6))),
  'quant-set-ev2-q9': ()=>mean(permutations(range(1,5)),a=>subsets(range(0,4),2).filter(([i,j])=>a[i]>a[j]).length),
  'quant-set-ev2-q10': ()=>{const memo={};const f=k=>k===1?F(0):memo[k]??=F(1,k).plus(sum(range(2,k-1),j=>F(1,k).times(f(j))));return f(100)},

  // quant-set-trading
  'quant-set-trading-q1': ()=>F(1,4).times(4).minus(F(3,4)),
  'quant-set-trading-q2': ()=>Number((100*maximize(f=>0.4*Math.log(1+2*f)+0.6*Math.log(1-f),0,0.9).x).toFixed(2)),
  'quant-set-trading-q3': ()=>Math.max(...range(50,200).map(s=>Math.max(s-100,0)-Math.max(s-110,0)-3)),
  'quant-set-trading-q4': ()=>9-100+95,
  'quant-set-trading-q5': ()=>{const [d,b]=solve([[100,1],[70,1]],[15,0]);return d.times(80).plus(b)},
  'quant-set-trading-q6': ()=>mean(product([10,-10],[10,-10]),([a,b])=>Math.max(100+a+b-100,0)),
  'quant-set-trading-q7': ()=>solve([[1]],[F(1,4).times(10)])[0],
  'quant-set-trading-q8': ()=>-10*95+4*101+6*98,
  'quant-set-trading-q9': ()=>mean(dice(3).filter(d=>d[0]===6),d=>d.reduce((a,b)=>a+b)),
  'quant-set-trading-q10': ()=>mean(dice(3).filter(d=>d.includes(6)),d=>d.reduce((a,b)=>a+b)),

  // quant-set-hard-1
  'quant-set-hard-1-q1': ()=>{const w=product(...Array(4).fill([1,0,0])).flatMap(b=>range(0,3).map(i=>({b,i})));return prob(w,({b})=>b.reduce((x,y)=>x+y)===2,({b,i})=>b[i]===1)},
  // One million parts, counted: 50,000 cracked, 950,000 not.
  'quant-set-hard-1-q2': ()=>{const cracked=50000,scratched=950000*8/100,clean=950000-scratched;const twice=[cracked*81/100,scratched,clean/100];return twice[0]/twice.reduce((a,b)=>a+b)},
  'quant-set-hard-1-q3': ()=>prob([1,1,1,2,2,3].flatMap((n,h)=>range(1,n).map(()=>({n,h}))),c=>c.n===3),
  'quant-set-hard-1-q4': ()=>{const w=p=>sum(product([1,0],[1,0],[1,0]).filter(t=>t.includes(1)),t=>t.reduce((a,x)=>a.times(x?p:F(1).minus(p)),F(1)));const [g,b]=[w(F(7,10)),w(F(4,10))];return g.over(g.plus(b))},
  // Update after each search in turn.
  'quant-set-hard-1-q5': ()=>{let p=[F(5,10),F(3,10),F(2,10)];for(const [room,miss] of [[0,F(2,10)],[1,F(4,10)],[0,F(2,10)]]){const v=p.map((x,i)=>i===room?x.times(miss):x);const all=sum(v);p=v.map(x=>x.over(all))}return p[2]},
  'quant-set-hard-1-q6': ()=>{const left=deck().filter(c=>!(c.suit===0&&(c.rank===1||c.rank===13)));const pair=r=>([a,b])=>a.rank===r&&b.rank===r;return prob(subsets(left,2),h=>pair(1)(h)||pair(13)(h),h=>pair(1)(h)||pair(13)(h)||pair(12)(h)||(h.some(c=>c.rank===1)&&h.some(c=>c.rank===13)))},
  'quant-set-hard-1-q7': ()=>integrate(p=>p**6*(1-p),0,1)/integrate(p=>p**4*(1-p),0,1),
  'quant-set-hard-1-q8': ()=>{const tail=m=>integrate(t=>Math.exp(-t/m)/m,2,2+40*m,4000);return tail(4)/(tail(4)+tail(1))},
  // Draw a number, then each witness has 20 equal cases: 16 right, 1 for each wrong number.
  'quant-set-hard-1-q9': ()=>{const says=n=>range(1,5).flatMap(k=>Array(k===n?16:1).fill(k));return prob(range(1,5).flatMap(n=>product([n],says(n),says(n))),([n])=>n===3,([,a,b])=>a===3&&b===3)},
  'quant-set-hard-1-q10': ()=>prob(product(range(0,9),range(0,9),range(0,9)),s=>s.every(x=>x<5),s=>s.includes(4)),

  // quant-set-hard-2
  'quant-set-hard-2-q1': ()=>{let v=0;for(let i=0;i<3;i++){const w=v;v=integrate(()=>w,0,w,2)/100+integrate(x=>x,w,100,2)/100}return v},
  'quant-set-hard-2-q2': ()=>maximize(t=>(100+t)/2-2/(1-t/100),0,99,99000).x,
  // Every rule of the form "hire the i-th if its rank so far is in the set", on every order.
  'quant-set-hard-2-q3': ()=>{const orders=permutations(range(1,4)).map(o=>({o,seen:o.map((x,i)=>o.slice(0,i+1).filter(y=>y<=x).length)}));const slots=[[0,1],[1,1],[1,2],[2,1],[2,2],[2,3]];const wins=range(0,63).map(m=>orders.filter(({o,seen})=>{let i=0;while(i<3&&!slots.some(([a,b],k)=>a===i&&b===seen[i]&&m>>k&1))i++;return o[i]<=2}).length);return F(Math.max(...wins),24)},
  'quant-set-hard-2-q4': ()=>{const value=seen=>{const go=mean(range(1,6),x=>seen.includes(x)?0:value([...seen,x]));return seen.length**2>=Number(go)?F(seen.length**2):go};return value([])},
  // The best cutoff against an opponent with cutoff c, in small steps of the value; c must answer itself.
  'quant-set-hard-2-q5': ()=>root(c=>{const below=x=>c*x+Math.max(0,x-c);return below(c)-integrate(below,0,c,100)-integrate(below,c,1,100)},0.1,0.99),
  'quant-set-hard-2-q6': ()=>{const ana=s=>s-integrate(u=>Math.min(1,1-u)-(s-u),0,s,20);return root(x=>ana(x)-integrate(ana,x,1,100),0.1,0.9)},
  // All 32 sets of spaces worth taking.
  'quant-set-hard-2-q7': ()=>Math.min(...range(0,31).map(m=>{let reach=1,cost=0;for(const d of [5,4,3,2,1])if(m>>(d-1)&1){cost+=reach/2*d;reach/=2}return cost+reach*10})),
  // Bet so that both colors leave the same guaranteed amount.
  'quant-set-hard-2-q8': ()=>{const v=(r,b)=>{if(!r||!b)return F(2).pow(r+b);const [x,y]=[v(r-1,b),v(r,b-1)];return x.times(y).times(2).over(x.plus(y))};return v(3,3).times(100)},
  'quant-set-hard-2-q9': ()=>{const memo={};const v=(r,b)=>memo[[r,b]]??=(()=>{const now=F(r,r+b);if(r+b===1)return now;const go=(r?now.times(v(r-1,b)):F(0)).plus(b?F(b,r+b).times(v(r,b-1)):0);return Number(go)>Number(now)?go:now})();return v(10,6)},
  // Repeated improvement over every allowed bet.
  'quant-set-hard-2-q10': ()=>{let v=range(0,20).map(x=>x>=8?1:0);for(let k=0;k<300;k++)v=v.map((old,x)=>x===0||x>=8?old:Math.max(...range(1,x).map(b=>0.4*v[Math.min(8,x+b)]+0.6*v[x-b])));return v[3]},

  // quant-set-hard-3
  'quant-set-hard-3-q1': ()=>steps(range(0,5),x=>x===0?[[1,1]]:[[F(1,2),x-1],[F(1,2),x+1]],2),
  'quant-set-hard-3-q2': ()=>steps(['-','H','HT'],s=>s==='-'?[[F(1,3),'H'],[F(2,3),'-']]:s==='H'?[[F(1,3),'H'],[F(2,3),'HT']]:[[F(1,3),'end'],[F(2,3),'-']],'-'),
  'quant-set-hard-3-q3': ()=>steps(range(1,6).flatMap(k=>range(1,k).map(i=>[k,i])),([k,i])=>[[F(1,2),i===1?[k+1,1]:[k,i-1]],[F(1,2),i===k?[k+1,k+1]:[k,i+1]]],[1,1]),
  'quant-set-hard-3-q4': ()=>steps(product(range(1,7),range(1,7),range(1,7)).filter(([a,b,c])=>a+b+c===9),s=>range(0,2).map(w=>[F(1,3),s.map((x,i)=>i===w?x+2:x-1)]),[2,3,4]),
  'quant-set-hard-3-q5': ()=>steps(range(0,3),l=>[[F(2,3),l+1],[F(1,3),0]],0),
  // First arrival at +3 on step n has probability 3/n times that of being there.
  'quant-set-hard-3-q6': ()=>{let term=0.4**3,total=0;for(let d=0;d<3000;d++){const n=3+2*d;total+=3/n*term;term*=(n+1)*(n+2)/((d+1)*(d+4))*0.24}return total},
  'quant-set-hard-3-q7': ()=>{let term=1,total=0;for(let k=1;k<3000;k++){total+=term;term*=(2*k-1)*2*k/(k*k)*0.21}return total},
  'quant-set-hard-3-q8': ()=>{let d=[[2,F(1)]];for(let n=5;n<24;n++){const next={};for(const [r,p] of d)for(const [s,q] of [[r+1,F(r,n)],[r,F(n-r,n)]])next[s]=(next[s]??F(0)).plus(p.times(q));d=Object.entries(next).map(([r,p])=>[Number(r),p])}return sum(d,([r,p])=>p.times(F(r,24)))},
  // Follow the walk step by step, and keep only the runs that end at 5.
  'quant-set-hard-3-q9': ()=>{let v=[0,0,1,0,0,0],won=0,time=0;for(let t=1;t<2000;t++){const n=v.map((_,x)=>(x>1?v[x-1]/2:0)+(x<4?v[x+1]/2:0));won+=n[5];time+=t*n[5];n[0]=n[5]=0;v=n}return time/won},
  'quant-set-hard-3-q10': ()=>prob(coins(10),c=>{let x=0;return c.every(f=>(x+=f==='H'?1:-1)>=0)}),

  // quant-set-hard-4
  'quant-set-hard-4-q1': ()=>100*integrate(t=>1-t**5-5*t**4*(1-t),0,1),
  'quant-set-hard-4-q2': ()=>{const n=400;let s=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=(i+0.5)/n,y=(j+0.5)/n;s+=Math.max(0,1-x-y)+Math.abs(x-y)}return s/n/n},
  // −ln of a uniform is exponential, so −ln of the product has density t·e^(−t).
  'quant-set-hard-4-q3': ()=>integrate(t=>t*Math.exp(-t),Math.log(4),60,6000),
  // The largest of the four gaps must be at least 2/3; each gap has density 3(1 − x)².
  'quant-set-hard-4-q4': ()=>4*integrate(x=>3*(1-x)**2,2/3,1),
  'quant-set-hard-4-q5': ()=>integrate(t=>1-(1-Math.exp(-t/6))**3,0,300,6000),
  'quant-set-hard-4-q6': ()=>{const n=600;let s=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=12*(i+0.5)/n,y=12*(j+0.5)/n;s+=Math.min(x,y,12-x,12-y)}return s/n/n},
  'quant-set-hard-4-q7': ()=>{const n=2000;let line=0,corner=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=2.5*(i+0.5)/n,y=2.5*(j+0.5)/n;if(x<1||y<1)line++;if(x*x+y*y<1)corner++}return corner/line},
  // By the middle time m: one job at least 2 before it, one at least 2 after.
  'quant-set-hard-4-q8': ()=>6*integrate(m=>(m-2)/10*(8-m)/10/10,2,8),
  // The ratio r has density 2/(1 + r)².
  'quant-set-hard-4-q9': ()=>integrate(r=>2*r/(1+r)**2,0,1),
  'quant-set-hard-4-q10': ()=>integrate(m=>m*2*(1-2*m),0,0.5)/integrate(m=>2*(1-2*m),0,0.5),

  // quant-set-hard-5
  // Draws still to come after a last number x: g(x) = 1 + ∫ g from x to 1, solved from x = 1 down.
  'quant-set-hard-5-q1': ()=>{const n=20000;let g=1,area=0;for(let i=0;i<n;i++){const next=g*(1+0.5/n)/(1-0.5/n);area+=(g+next)/2/n;g=next}return 1+area},
  'quant-set-hard-5-q2': ()=>{let d=[F(1),...Array(6).fill(F(0))];for(let i=0;i<10;i++)d=d.map((p,k)=>p.times(F(k,6)).plus(k?d[k-1].times(F(7-k,6)):0));return sum(d,(p,k)=>p.times(k))},
  'quant-set-hard-5-q3': ()=>steps(range(0,6),m=>[[F(1,2),m|1],[F(1,3),m|2],[F(1,6),m|4]].map(([p,t])=>[p,t===7?'end':t]),0),
  'quant-set-hard-5-q4': ()=>mean(permutations(range(1,7)),a=>a.filter((v,i)=>v===i+1).length**2),
  'quant-set-hard-5-q5': ()=>{const cases=range(0,18).flatMap(x=>range(0,18-x).map(y=>({x,y,w:F(choose(18,x)*choose(18-x,y)*4n**BigInt(18-x-y),6n**18n)})));const e=f=>sum(cases,c=>c.w.times(f(c)));return e(c=>c.x*c.y).minus(e(c=>c.x).times(e(c=>c.y)))},
  // All 945 ways to pair ten ends; ends 2i and 2i + 1 belong to one cable.
  'quant-set-hard-5-q6': ()=>{const pairings=e=>e.length?e.slice(1).flatMap(x=>pairings(e.slice(1).filter(y=>y!==x)).map(p=>[[e[0],x],...p])):[[]];return mean(pairings(range(0,9)),p=>{const to={};for(const [a,b] of p){to[a]=b;to[b]=a}const seen=new Set();let loops=0;for(let c=0;c<5;c++){if(seen.has(c))continue;loops++;let end=2*c;do{seen.add(end>>1);end=to[end^1]}while(!seen.has(end>>1))}return loops})},
  'quant-set-hard-5-q7': ()=>{const days=range(0,4).flatMap(n=>product(...Array(n).fill([10,30])).flatMap(s=>Array(2**(4-n)).fill(s.reduce((a,b)=>a+b,0))));return variance(days,x=>x)},
  'quant-set-hard-5-q8': ()=>mean(subsets(range(1,10),3),red=>10-red[2]),
  // A random order of all desks, where blocked desks are skipped, gives the same choices.
  'quant-set-hard-5-q9': ()=>mean(permutations(range(0,4)),o=>o.reduce((taken,d)=>taken.some(t=>Math.abs(t-d)===1)?taken:[...taken,d],[]).length),
  'quant-set-hard-5-q10': ()=>{const n=500;let a=0,b=0,ab=0,aa=0,bb=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=(Math.max(i,j)+0.5)/n,y=(Math.min(i,j)+0.5)/n;a+=x;b+=y;ab+=x*y;aa+=x*x;bb+=y*y}const m=n*n;return (ab/m-a*b/m/m)/Math.sqrt((aa/m-(a/m)**2)*(bb/m-(b/m)**2))},

  // quant-set-hard-6
  'quant-set-hard-6-q1': ()=>100*maximize(f=>0.2*Math.log(1+3*f)+0.3*Math.log(1+f)+0.5*Math.log(1-f),0,0.99,99000).x,
  'quant-set-hard-6-q2': ()=>{let best={y:-Infinity};for(let a=1;a<199;a++)for(let b=1;a+b<200;b++){const c=200-a-b;const y=0.5*Math.log(4*a/200)+0.3*Math.log(4*b/200)+0.2*Math.log(2*c/200);if(y>best.y)best={y,c}}return best.c/2},
  // The cheapest mix of the two calls that covers the third at every final price.
  'quant-set-hard-6-q3': ()=>{const pay=(s,k)=>Math.max(s-k,0);let best=Infinity;for(let a=0;a<=60;a++)for(let b=-60;b<=60;b++)if(range(0,400).every(s=>a*pay(s,90)+b*pay(s,120)>=30*pay(s,100)))best=Math.min(best,(15*a+3*b)/30);return best},
  // Buy the call, sell the put, sell the stock short and lend: nothing is left at expiry, so nothing may be earned now.
  'quant-set-hard-6-q4': ()=>{const left=range(0,150).map(s=>Math.max(s-52,0)-Math.max(52-s,0)-s+52);if(left.some(x=>x!==0))throw new Error('not a hedge');return root(c=>-c+4+50-1.5-52*0.96,-50,50)},
  'quant-set-hard-6-q5': ()=>root(ask=>[90,100,110].reduce((t,v)=>t+(0.7/2+(v>ask?0.3:0))*(ask-v)/3,0),100.001,109.999),
  'quant-set-hard-6-q6': ()=>mean(product([40,60],range(0,5),range(0,5)).filter(([v,...who])=>who.every(w=>w<2?v===60:w%2===0)),([v])=>v),
  'quant-set-hard-6-q7': ()=>Math.sqrt(-maximize(n=>-((100*2)**2+(3*n)**2-2*n*0.8*200*3),0,100).y),
  // Add up the covariance table for two sizes, then remove the part that shrinks like 1/n.
  'quant-set-hard-6-q8': ()=>{const inv=n=>{let v=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++)v+=i===j?100:10;return v/n/n};return 1/Math.sqrt(2*inv(1000)-inv(500))},
  'quant-set-hard-6-q9': ()=>maximize(b=>(90-b)*(range(1,4000).filter(i=>(i-0.5)/40*2/3<b).length/4000)**2,40,80,80).x,
  'quant-set-hard-6-q10': ()=>maximize(b=>range(0,1999).reduce((t,i)=>{const v=(i+0.5)/20;return v<=b?t+(v+20-b)/2000:t},0),0,100,400).x,
};
