"use client";
import { useEffect } from 'react';
import { CircleMarker,Popup,useMap } from 'react-leaflet';
import LeafletBaseMap from '@/shared/components/OsmBaseMap/LeafletBaseMap';
import { number,percent,type Heatmap } from './model';
function Bounds({items}:{items:Heatmap['items']}){
  const map=useMap();
  useEffect(()=>{map.fitBounds(items.map(item=>[item.lat,item.lng] as [number,number]),{padding:[28,28],maxZoom:14});},[map,items]);
  return null;
}
export default function HeatmapView({data}:{data:Heatmap}){
  if(!data.items.length)return null;
  return <LeafletBaseMap center={{lat:data.items[0].lat,lng:data.items[0].lng}} zoom={12} className="insights-map">
    <Bounds items={data.items}/>{data.items.map(item=><CircleMarker key={item.tourist_spot_id} center={[item.lat,item.lng]} radius={6+24*Math.sqrt(item.weight)} pathOptions={{color:'#25643F',fillColor:'#E8772E',fillOpacity:0.65,weight:2}}>
      <Popup><strong>{item.name}</strong><br/>{number(item.visit_count)} visitas · {percent(item.weight)}</Popup>
    </CircleMarker>)}
  </LeafletBaseMap>;
}
