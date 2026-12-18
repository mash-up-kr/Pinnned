import{j as e}from"./jsx-runtime-u17CrQMm.js";import{H as j}from"./iframe-B4Q4vNsw.js";import{K as k}from"./index-DGbsXFXK.js";import{B as v}from"./BottomNav-CP3HxGHU.js";import{B as b}from"./button-cta-DlEXwd8y.js";import{c as S}from"./copy-text-gWIRJPkl.js";import{H as w}from"./header-Bqqw7f3y.js";import{Q as E}from"./query-feedback-Cpqc5vry.js";import{s as y}from"./toast-D5vaYqpa.js";import"./preload-helper-PPVm8Dsz.js";import"./utils-WKja2AN6.js";import"./locale-context-D9wSpn-O.js";import"./index-CqkPUm8v.js";import"./input-CK5ruff5.js";import"./dialog-a4l45shR.js";import"./portal-container-GTxcymUX.js";import"./use-back-close-nm1kXfrc.js";import"./button-CaKpupBA.js";import"./index-B4LZYtsC.js";import"./x-j7PYsYCz.js";import"./createLucideIcon-Bs_pV7lQ.js";import"./index-QxvFVmGe.js";import"./index-CjaDJafc.js";import"./index-4Ts1bfsd.js";import"./index-CLntaS6h.js";import"./modal-QhG3bdOg.js";import"./arrow-left-DW5hKvg6.js";function f({title:r,children:s}){return e.jsxs("div",{className:"flex min-h-[var(--app-vh)] flex-col bg-bg-neutral-subtle",children:[e.jsx(w,{title:r}),e.jsx("main",{className:"flex flex-1 flex-col justify-center gap-4 px-4",children:s})]})}function x({empty:r,pending:s}){const[a,h]=j.useState(!!s);return e.jsx(f,{title:"여행 앨범",children:e.jsx(E,{message:r?"아직 여행 기록이 없어요. 지도에 첫 기록을 남겨 보세요.":"사진을 불러오지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.",actionLabel:r?"지도에 기록하기":void 0,pending:a,onAction:()=>{r||(h(!0),window.setTimeout(()=>h(!1),1400))}})})}function A(){const r="bottom-[calc(max(env(safe-area-inset-bottom),34px)+91px)]";return e.jsxs(f,{title:"마이페이지",children:[e.jsx(b,{onClick:()=>{S("abc123","초대코드가 복사됐어요",r)},children:"초대코드 복사"}),e.jsx(b,{variant:"secondary",onClick:()=>y({message:"사진을 불러오지 못했어요. 인터넷 연결 상태를 확인하고 다시 시도해 주세요.",icon:"alert",className:r}),children:"긴 오류 안내 보기"}),e.jsx(b,{variant:"secondary",onClick:()=>{const s={message:"초대코드가 복사됐어요",className:r};y(s),y(s)},children:"같은 알림 두 번 호출"}),e.jsx("div",{className:"fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),34px)]",children:e.jsx(v,{active:"my-page"})})]})}const L={"album-error":e.jsx(x,{}),"album-retrying":e.jsx(x,{pending:!0}),"album-empty":e.jsx(x,{empty:!0}),alerts:e.jsx(A,{})};function P({story:r,screen:s}){const a=new URL("iframe.html",window.location.href);return new URLSearchParams(window.location.search).has("mobile-screen")&&s?e.jsx(k,{children:L[s]}):(a.searchParams.set("id",r??`ui-changes-mobile--${s}`),a.searchParams.set("viewMode","story"),s&&a.searchParams.set("mobile-screen","1"),e.jsx("iframe",{title:"모바일 UI 미리보기",src:a.toString(),className:"mx-auto block h-[min(812px,var(--app-vh))] w-full max-w-[375px] border-0 bg-bg-neutral-subtle"}))}const se={id:"ui-changes-mobile",title:"Figma 최신화/공통 UI 및 인터랙션/모바일 미리보기",component:P,parameters:{layout:"fullscreen"}},n={name:"앨범 조회 오류",args:{screen:"album-error"}},o={name:"앨범 재시도 중",args:{screen:"album-retrying"}},t={name:"앨범 빈 상태",args:{screen:"album-empty"}},i={name:"복사와 하단 탭 위 토스트",args:{screen:"alerts",story:"ui-changes-mobile--alerts-story"}},c={name:"팟 참여 처리 중",args:{story:"ui-changes-ticket--pending"}},m={name:"영어 랜딩",args:{story:"ui-changes-landing--english"}},l={name:"첫 로그인 화면 언어 선택",args:{story:"ui-changes-landing--ios"}},g={name:"마이페이지 언어 선택",args:{story:"ui-changes-my-page--default"}},u={name:"영어 피드백",args:{story:"ui-changes-feedback--english"}},p={name:"영어 차단 목록",args:{story:"ui-changes-blocked-users--english"}},d={name:"영어 참여 티켓",args:{story:"ui-changes-ticket--english"}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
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
  name: "첫 로그인 화면 언어 선택",
  args: {
    story: "ui-changes-landing--ios"
  }
}`,...l.parameters?.docs?.source}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  name: "마이페이지 언어 선택",
  args: {
    story: "ui-changes-my-page--default"
  }
}`,...g.parameters?.docs?.source}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  name: "영어 피드백",
  args: {
    story: "ui-changes-feedback--english"
  }
}`,...u.parameters?.docs?.source}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  name: "영어 차단 목록",
  args: {
    story: "ui-changes-blocked-users--english"
  }
}`,...p.parameters?.docs?.source}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  name: "영어 참여 티켓",
  args: {
    story: "ui-changes-ticket--english"
  }
}`,...d.parameters?.docs?.source}}};const ae=["AlbumError","AlbumRetrying","AlbumEmpty","AlertsStory","Joining","EnglishLanding","LandingLanguage","MyPageLanguage","EnglishFeedback","EnglishBlocked","EnglishTicket"];export{t as AlbumEmpty,n as AlbumError,o as AlbumRetrying,i as AlertsStory,p as EnglishBlocked,u as EnglishFeedback,m as EnglishLanding,d as EnglishTicket,c as Joining,l as LandingLanguage,g as MyPageLanguage,ae as __namedExportsOrder,se as default};
