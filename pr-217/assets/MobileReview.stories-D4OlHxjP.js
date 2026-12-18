import{j as e}from"./jsx-runtime-u17CrQMm.js";import{H as y}from"./iframe-DhOv8FoX.js";import{K as f}from"./index-3adMEn9W.js";import{B as j}from"./BottomNav-0MYe9xug.js";import{B as d}from"./button-cta-DlEXwd8y.js";import{c as k}from"./copy-text-D0IT6r63.js";import{H as v}from"./header-2mGPzhl9.js";import{Q as w}from"./query-feedback-Dy7nWNuD.js";import{s as h}from"./toast-DGNeHy9C.js";import"./preload-helper-PPVm8Dsz.js";import"./utils-WKja2AN6.js";import"./locale-context-Bh-5emvO.js";import"./index-CqkPUm8v.js";import"./input-CK5ruff5.js";import"./dialog-CAqiDsPr.js";import"./portal-container-CE0wjjLk.js";import"./use-back-close-B4mWF_0H.js";import"./button-BGKnmB6V.js";import"./index-B0ufk10O.js";import"./x-ndDm4xy3.js";import"./createLucideIcon-DOMBxj8v.js";import"./index-mpc1t2KK.js";import"./index-BonXDEjW.js";import"./index-DeirKNea.js";import"./index-cDib1aEh.js";import"./modal-pfiaUnH9.js";import"./arrow-left-BBLpQIqY.js";function x({title:r,children:s}){return e.jsxs("div",{className:"flex min-h-[var(--app-vh)] flex-col bg-bg-neutral-subtle",children:[e.jsx(v,{title:r}),e.jsx("main",{className:"flex flex-1 flex-col justify-center gap-4 px-4",children:s})]})}function b({empty:r,pending:s}){const[a,g]=y.useState(!!s);return e.jsx(x,{title:"여행 앨범",children:e.jsx(w,{message:r?"아직 여행 기록이 없어요. 지도에 첫 기록을 남겨 보세요.":"사진을 불러오지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.",actionLabel:r?"지도에 기록하기":void 0,pending:a,onAction:()=>{r||(g(!0),window.setTimeout(()=>g(!1),1400))}})})}function E(){const r="bottom-[calc(max(env(safe-area-inset-bottom),34px)+91px)]";return e.jsxs(x,{title:"마이페이지",children:[e.jsx(d,{onClick:()=>{k("abc123","초대코드가 복사됐어요",r)},children:"초대코드 복사"}),e.jsx(d,{variant:"secondary",onClick:()=>h({message:"사진을 불러오지 못했어요. 인터넷 연결 상태를 확인하고 다시 시도해 주세요.",icon:"alert",className:r}),children:"긴 오류 안내 보기"}),e.jsx(d,{variant:"secondary",onClick:()=>{const s={message:"초대코드가 복사됐어요",className:r};h(s),h(s)},children:"같은 알림 두 번 호출"}),e.jsx("div",{className:"fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),34px)]",children:e.jsx(j,{active:"my-page"})})]})}const S={"album-error":e.jsx(b,{}),"album-retrying":e.jsx(b,{pending:!0}),"album-empty":e.jsx(b,{empty:!0}),alerts:e.jsx(E,{})};function A({story:r,screen:s}){const a=new URL("iframe.html",window.location.href);return new URLSearchParams(window.location.search).has("mobile-screen")&&s?e.jsx(f,{children:S[s]}):(a.searchParams.set("id",r??`ui-changes-mobile--${s}`),a.searchParams.set("viewMode","story"),s&&a.searchParams.set("mobile-screen","1"),e.jsx("iframe",{title:"모바일 UI 미리보기",src:a.toString(),className:"mx-auto block h-[min(812px,var(--app-vh))] w-full max-w-[375px] border-0 bg-bg-neutral-subtle"}))}const ee={id:"ui-changes-mobile",title:"Figma 최신화/공통 UI 및 인터랙션/모바일 미리보기",component:A,parameters:{layout:"fullscreen"}},n={name:"앨범 조회 오류",args:{screen:"album-error"}},o={name:"앨범 재시도 중",args:{screen:"album-retrying"}},t={name:"앨범 빈 상태",args:{screen:"album-empty"}},i={name:"복사와 하단 탭 위 토스트",args:{screen:"alerts",story:"ui-changes-mobile--alerts-story"}},c={name:"팟 참여 처리 중",args:{story:"ui-changes-ticket--pending"}},m={name:"영어 랜딩",args:{story:"ui-changes-landing--english"}},l={name:"영어 피드백",args:{story:"ui-changes-feedback--english"}},p={name:"영어 차단 목록",args:{story:"ui-changes-blocked-users--english"}},u={name:"영어 참여 티켓",args:{story:"ui-changes-ticket--english"}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  name: "앨범 조회 오류",
  args: {
    screen: "album-error"
  }
}`,...n.parameters?.docs?.source}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  name: "앨범 재시도 중",
  args: {
    screen: "album-retrying"
  }
}`,...o.parameters?.docs?.source}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  name: "앨범 빈 상태",
  args: {
    screen: "album-empty"
  }
}`,...t.parameters?.docs?.source}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  name: "복사와 하단 탭 위 토스트",
  args: {
    screen: "alerts",
    story: "ui-changes-mobile--alerts-story"
  }
}`,...i.parameters?.docs?.source}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  name: "팟 참여 처리 중",
  args: {
    story: "ui-changes-ticket--pending"
  }
}`,...c.parameters?.docs?.source}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  name: "영어 랜딩",
  args: {
    story: "ui-changes-landing--english"
  }
}`,...m.parameters?.docs?.source}}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  name: "영어 피드백",
  args: {
    story: "ui-changes-feedback--english"
  }
}`,...l.parameters?.docs?.source}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  name: "영어 차단 목록",
  args: {
    story: "ui-changes-blocked-users--english"
  }
}`,...p.parameters?.docs?.source}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  name: "영어 참여 티켓",
  args: {
    story: "ui-changes-ticket--english"
  }
}`,...u.parameters?.docs?.source}}};const re=["AlbumError","AlbumRetrying","AlbumEmpty","AlertsStory","Joining","EnglishLanding","EnglishFeedback","EnglishBlocked","EnglishTicket"];export{t as AlbumEmpty,n as AlbumError,o as AlbumRetrying,i as AlertsStory,p as EnglishBlocked,l as EnglishFeedback,m as EnglishLanding,u as EnglishTicket,c as Joining,re as __namedExportsOrder,ee as default};
