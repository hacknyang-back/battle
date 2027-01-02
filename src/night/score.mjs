export const START=1000;
// 표시와 순위에만 쓴다. 심판의 물고기 계산은 정수뿐이다.
export const score=fish=>fish<=0?0:Math.max(0,Math.round((5+Math.log2(fish/START))*10)/10);
export const marks=[[10,'괴물 구간'],[12,'전설의 밤'],[15,'바다가 이름을 기억한다']];
export const markOf=s=>marks.findLast(([at])=>s>=at)?.[1]??null;
export const times=(fish,percent)=>Math.floor(fish*percent/100);
