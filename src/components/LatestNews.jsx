import React, {useEffect,useState,useRef} from 'react';
import {getLatestNews, PUBLIC_API_BASE_URL as base} from './latestNewsApi'
import '../css/LatestNews.css'

export default function LatestNews(){
 const [news,setNews]=useState([]),[paused,setPaused]=useState(false),[selected,setSelected]=useState(null);
 const dialog=useRef(null);
 const [error,setError]=useState(false),[loaded,setLoaded]=useState(false);
 useEffect(()=>{const c=new AbortController();async function load(){try{const data=await getLatestNews(c.signal);if(!c.signal.aborted){setNews(data);setError(false);setLoaded(true); }}catch(e){if(!c.signal.aborted){setError(true);console.error('Latest news unavailable',e);}}}load();const timer=setInterval(load,60000);return()=>{c.abort();clearInterval(timer);};},[]);
 useEffect(()=>{if(selected&&!dialog.current.open)dialog.current.showModal();},[selected]);
 const group=(copy)=> <div className="sv-news-group" aria-hidden={copy||undefined}>{news.map((n,i)=><div className="sv-news-item" key={n.bannerId}><span>✦ News {i+1}:</span>{n.bannerType==='IMAGE'&&n.imageUrl?<button type="button" tabIndex={copy?-1:0} onClick={()=>setSelected(n)}><img src={base+n.imageUrl} alt={n.altText||n.title}/>{n.title}</button>:<strong>{n.title}{n.subtitle?' — '+n.subtitle:''}</strong>}</div>)}</div>;
 return <>{news.length===0&&(error||loaded)&&<section className="sv-news-strip" aria-label="Latest news"><strong className="sv-news-label">LATEST NEWS</strong><span role="status" style={{padding:"12px"}}>{error?"Latest news temporarily unavailable.":"No latest news available."}</span></section>}{news.length>0&&<section className="sv-news-strip" aria-label="Latest news"><strong className="sv-news-label">LATEST NEWS</strong><div className="sv-news-viewport"><div className="sv-news-track" style={{animationDuration:`${Math.max(25,news.length*10)}s`,animationPlayState:paused||selected?'paused':undefined}}>{group(false)}{group(true)}</div></div><button className="sv-news-label" type="button" aria-label={paused?'Play news':'Pause news'} onClick={()=>setPaused(v=>!v)}>{paused?'▶':'Ⅱ'}</button></section>}<dialog ref={dialog} className="sv-news-dialog" onClose={()=>setSelected(null)} aria-label={selected?.title||'News image'}>{selected&&<><button type="button" onClick={()=>dialog.current.close()} aria-label="Close image">×</button><h2>{selected.title}</h2><img src={base+selected.imageUrl} alt={selected.altText||selected.title}/><p>{selected.subtitle}</p></>}</dialog></>;
}
