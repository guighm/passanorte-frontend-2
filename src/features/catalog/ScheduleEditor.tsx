"use client";
import Button from '@/shared/components/Button';
import { Field } from '@/features/panel-management/components';
import { Select } from '@/features/catalog/components';
import type { ScheduleWindow } from '@/features/catalog/model';
const days=['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
export default function ScheduleEditor({value,onChange,error,disabled,timezone}:{value:ScheduleWindow[];onChange:(value:ScheduleWindow[])=>void;error?:string;disabled?:boolean;timezone:string}){
  function update(index:number,patch:Partial<ScheduleWindow>){onChange(value.map((entry,i)=>i===index?{...entry,...patch}:entry));}
  return <fieldset className="catalog-schedule" disabled={disabled}><legend>Horários de funcionamento</legend><p>Fuso: {timezone}. Adicione vários intervalos por dia. Para cruzar meia-noite, divida o período em dois dias.</p>
    {!value.length&&<p className="notice-card">Sem horários cadastrados. Isso não garante que o ponto esteja aberto.</p>}
    {value.map((entry,index)=><div className="catalog-window" key={index}>
      <Select label={`Dia do intervalo ${index+1}`} value={entry.day_of_week} onChange={e=>update(index,{day_of_week:Number(e.target.value)})}>{days.map((day,i)=><option value={i} key={day}>{day}</option>)}</Select>
      <Field name={'opens-'+index} label={`Abertura ${index+1}`} placeholder="09:00" maxLength={5} value={entry.all_day?'00:00':entry.opens_at} disabled={disabled||entry.all_day} onChange={e=>update(index,{opens_at:e.target.value})}/>
      <Field name={'closes-'+index} label={`Fechamento ${index+1}`} placeholder="18:00 ou 24:00" maxLength={5} value={entry.all_day?'24:00':entry.closes_at} disabled={disabled||entry.all_day} onChange={e=>update(index,{closes_at:e.target.value})}/>
      <label className="catalog-check"><input type="checkbox" checked={!!entry.all_day} onChange={e=>update(index,{all_day:e.target.checked})}/>24 horas</label><Button variant="secondary" aria-label={`Remover intervalo ${index+1}`} onClick={()=>onChange(value.filter((_,i)=>i!==index))}>Remover</Button>
    </div>)}
    {error&&<p className="field-error" role="alert">{error}</p>}
    <Button variant="secondary" disabled={disabled||value.length>=168} onClick={()=>onChange([...value,{day_of_week:0,opens_at:'09:00',closes_at:'18:00',all_day:false}])}>Adicionar intervalo</Button>
  </fieldset>;
}
