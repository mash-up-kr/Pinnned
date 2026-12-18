import{j as u}from"./jsx-runtime-u17CrQMm.js";import{H as d}from"./iframe-DhOv8FoX.js";import{u as f}from"./RouterProvider-iiLTCVVb.js";import{u as A}from"./pot.store-C37JplRO.js";import{b as p,l as I,a as l}from"./region-name-context-CU6QLf65.js";import{p as q}from"./profile-BDpik7Ld.js";import"./index.esm-BibNv6Rj.js";import"./TicketPrintStage-BuRp93aU.js";import{u as i}from"./session.store-p2ijH0uO.js";import{A as h}from"./app-splash-DUoud1wk.js";const w=`
  query Me {
    me {
      id
      nickname
      profileImage
      profileImageUrl
    }
  }
`,E=`
  mutation Withdraw {
    withdraw
  }
`;function x(e){return{id:e.id,nickname:e.nickname,profileImageUrl:e.profileImageUrl??q(e.profileImage)}}async function S(){const e=await p.request(w);return x(e.me)}async function K(){await p.request(E)}const y={all:["user"],me:()=>[...y.all,"me"]};function U(e={}){return I({queryKey:y.me(),queryFn:S,...e})}function g(){const[e,r]=d.useState(!1);return d.useEffect(()=>{const s=i.persist;if(s?.hasHydrated()??!0){r(!0);return}return s?.onFinishHydration(()=>r(!0))},[]),e}function N({children:e}){const r=i(t=>t.isAuthenticated),s=i(t=>t.currentUser?.id??null),c=i(t=>t.login),n=i(t=>t.logout),o=g(),m=f(),a=U({enabled:o,retry:!1});d.useEffect(()=>{if(!o)return;const t=a.isError&&(!r||!l());if(a.data&&!t){c(a.data);return}t&&(n(),A.getState().resetPots(),m.navigate({to:"/"}))},[o,r,c,n,a.data,a.isError,m]);const R=a.data!==void 0||r&&s!==null;return!o||!R?u.jsx(h,{}):u.jsx(u.Fragment,{children:e})}function j({children:e}){const r=i(o=>o.isAuthenticated),s=g(),c=f(),n=r&&l()!==null;return d.useEffect(()=>{!s||!n||c.navigate({to:"/map-google",replace:!0})},[s,n,c]),!s||n?u.jsx(h,{}):u.jsx(u.Fragment,{children:e})}N.__docgenInfo={description:"",methods:[],displayName:"RequireAuth",props:{children:{required:!0,tsType:{name:"ReactReactNode",raw:"React.ReactNode"},description:""}}};j.__docgenInfo={description:"",methods:[],displayName:"RedirectIfAuthed",props:{children:{required:!0,tsType:{name:"ReactReactNode",raw:"React.ReactNode"},description:""}}};export{j as R,N as a,U as u,K as w};
