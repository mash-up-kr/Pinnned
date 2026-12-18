import{j as l}from"./jsx-runtime-u17CrQMm.js";import{a as u,M as d}from"./app-preview-BABQilFz.js";import"./iframe-DhOv8FoX.js";import"./preload-helper-PPVm8Dsz.js";import"./QueryClientProvider-GYFP-0Zj.js";import"./RouterProvider-iiLTCVVb.js";import"./index-DeirKNea.js";import"./index-cDib1aEh.js";import"./index-BSJ3d5uW.js";import"./index-3adMEn9W.js";import"./locale-context-Bh-5emvO.js";import"./icon-zzz-CztlOqKl.js";import"./photo.ut-D7Yj8WvA.js";import"./photo-B5pxqOQ9.js";import"./index.esm-BibNv6Rj.js";import"./session.store-p2ijH0uO.js";import"./middleware-Djvw55xs.js";import"./profile-BDpik7Ld.js";import"./icon-camera-add-DkuJsCcd.js";import"./utils-WKja2AN6.js";import"./guards-CTwH69xj.js";import"./pot.store-C37JplRO.js";import"./region-name-context-CU6QLf65.js";import"./TicketPrintStage-BuRp93aU.js";import"./app-splash-DUoud1wk.js";import"./mobile-layout-Cogd4OYc.js";import"./header-2mGPzhl9.js";import"./x-ndDm4xy3.js";import"./createLucideIcon-DOMBxj8v.js";import"./arrow-left-BBLpQIqY.js";import"./toast-DGNeHy9C.js";import"./portal-container-CE0wjjLk.js";import"./button-cta-DlEXwd8y.js";import"./index-CqkPUm8v.js";import"./dialog-CAqiDsPr.js";import"./use-back-close-B4mWF_0H.js";import"./button-BGKnmB6V.js";import"./index-B0ufk10O.js";import"./index-mpc1t2KK.js";import"./index-BonXDEjW.js";import"./modal-pfiaUnH9.js";import"./app-C3mMJJJH.js";import"./icon-alert-danger-DPwE310L.js";import"./profile-card-wiPJv1c7.js";import"./chevron-right-B3N6enSL.js";import"./openMapTipsOverlay-dRiNB4Qn.js";import"./icon-add-C34wxJYV.js";import"./logo-pinnned-BTlNSZ2c.js";import"./TravelMapGoogle-BylDKI7L.js";import"./icon-chevron-right-BbEzz3H3.js";import"./BottomNav-0MYe9xug.js";const{userEvent:m,within:p}=__STORYBOOK_MODULE_TEST__;function g({outcome:e="success",language:o="ko"}){return l.jsx(u,{path:"/my-page/feedback",component:d,language:o,options:{authenticated:!0,outcome:e}})}const ue={id:"ui-changes-feedback",title:"Figma 최신화/마이페이지 및 피드백/피드백 작성",component:g,parameters:{layout:"fullscreen"}},c=async({canvasElement:e})=>{const o=p(e);await m.click(await o.findByRole("button",{name:"4점"})),await m.type(o.getByRole("textbox"),"지도에서 여행을 다시 볼 수 있어 좋았어요.")},t={name:"기본 작성 폼"},n={name:"영어",args:{language:"en"}},a={name:"작성 취소 팝업",play:async e=>{await c(e),await m.click(p(e.canvasElement).getByRole("button",{name:"뒤로 가기"}))}},r={name:"전송 중",args:{outcome:"pending"},play:async e=>{await c(e),await m.click(p(e.canvasElement).getByRole("button",{name:"피드백 보내기"}))}},i={name:"전송 성공",play:r.play},s={name:"전송 실패",args:{outcome:"failure"},play:r.play};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  name: "기본 작성 폼"
}`,...t.parameters?.docs?.source},description:{story:"2026-11-05 · #167. 별점, 5,000자 입력, 하단 CTA.",...t.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  name: "영어",
  args: {
    language: "en"
  }
}`,...n.parameters?.docs?.source}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  name: "작성 취소 팝업",
  play: async context => {
    await fillDraft(context);
    await userEvent.click(within(context.canvasElement).getByRole("button", {
      name: "뒤로 가기"
    }));
  }
}`,...a.parameters?.docs?.source},description:{story:"Figma 4200-19654. 작성 중 뒤로 가면 초안을 버릴지 묻는다.",...a.parameters?.docs?.description}}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  name: "전송 중",
  args: {
    outcome: "pending"
  },
  play: async context => {
    await fillDraft(context);
    await userEvent.click(within(context.canvasElement).getByRole("button", {
      name: "피드백 보내기"
    }));
  }
}`,...r.parameters?.docs?.source}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  name: "전송 성공",
  play: Pending.play
}`,...i.parameters?.docs?.source}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  name: "전송 실패",
  args: {
    outcome: "failure"
  },
  play: Pending.play
}`,...s.parameters?.docs?.source}}};const de=["Form","English","Discard","Pending","Success","Failure"];export{a as Discard,n as English,s as Failure,t as Form,r as Pending,i as Success,de as __namedExportsOrder,ue as default};
