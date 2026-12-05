"use client";
import { useEffect,useRef } from 'react';
import type { IScannerControls } from '@zxing/browser';
export default function QRScanner({onDecoded,onUnavailable}:{onDecoded:(code:string)=>void;onUnavailable:(message:string)=>void}){
  const video=useRef<HTMLVideoElement>(null),decoded=useRef(onDecoded),unavailable=useRef(onUnavailable);
  useEffect(()=>{decoded.current=onDecoded;unavailable.current=onUnavailable;});
  useEffect(()=>{
    let cancelled=false,read=false,stream:MediaStream|undefined,controls:IScannerControls|undefined;
    const stop=()=>{controls?.stop();stream?.getTracks().forEach(track=>track.stop());};
    void (async()=>{
      try{
        if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('unavailable');
        const {BrowserQRCodeReader}=await import('@zxing/browser');
        if(cancelled)return;
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        if(cancelled){stop();return;}
        controls=await new BrowserQRCodeReader().decodeFromStream(stream,video.current!,result=>{
          if(cancelled||read||!result)return;read=true;stop();decoded.current(result.getText());
        });
        if(cancelled||read)stop();
      }catch(error){stop();if(!cancelled)unavailable.current(error instanceof DOMException&&error.name==='NotAllowedError'?'Permissão de câmera recusada. Digite o código abaixo.':'Câmera indisponível. Use HTTPS e permita o acesso à câmera, ou digite o código abaixo.');}
    })();
    return ()=>{cancelled=true;stop();};
  },[]);
  return <div className="coupon-camera"><video ref={video} muted playsInline aria-label="Câmera para leitura do QR do cupom"/><p role="status">Aponte para o QR. A leitura apenas preenche o código; você confirma a validação.</p></div>;
}
