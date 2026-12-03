/** Exact highest matching Y, even for non-monotonic Basic threshold curves. */
export function heightLookup(values,highest){
  const thresholds=[],heights=[];let maximum=-Infinity;
  for(let y=highest;y>0;y--){
    const threshold=values[Math.max(0,Math.min(y,values.length-1))],value=threshold===1?Infinity:threshold;
    if(value>maximum){maximum=value;thresholds.push(value);heights.push(y);}
  }
  return noise=>{
    let lo=0,hi=thresholds.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(thresholds[mid]===Infinity||thresholds[mid]>noise)hi=mid;else lo=mid+1;}
    return lo<heights.length?heights[lo]:0;
  };
}
