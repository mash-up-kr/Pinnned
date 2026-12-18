import{j as l}from"./jsx-runtime-u17CrQMm.js";import{a as u,M as d}from"./app-preview-CIX3uTw3.js";import"./iframe-B4Q4vNsw.js";import"./preload-helper-PPVm8Dsz.js";import"./QueryClientProvider-CFqZEbPz.js";import"./RouterProvider-CgFzbvqu.js";import"./index-4Ts1bfsd.js";import"./index-CLntaS6h.js";import"./index-DWWbm6uO.js";import"./index-DGbsXFXK.js";import"./locale-context-D9wSpn-O.js";import"./icon-zzz-CztlOqKl.js";import"./photo.ut-M0rm76aP.js";import"./photo-B5pxqOQ9.js";import"./index.esm-Djswrz48.js";import"./session.store-BimLaQlZ.js";import"./middleware-Djvw55xs.js";import"./profile-CbNlOwls.js";import"./icon-camera-add-DkuJsCcd.js";import"./utils-WKja2AN6.js";import"./guards-BoAhyh34.js";import"./pot.store-BX7SUtMM.js";import"./region-name-context-BrOWwFUJ.js";import"./TicketPrintStage-BfIQR5pl.js";import"./app-splash-CBfgHpqL.js";import"./mobile-layout-Cogd4OYc.js";import"./header-Bqqw7f3y.js";import"./x-j7PYsYCz.js";import"./createLucideIcon-Bs_pV7lQ.js";import"./arrow-left-DW5hKvg6.js";import"./toast-D5vaYqpa.js";import"./portal-container-GTxcymUX.js";import"./button-cta-DlEXwd8y.js";import"./index-CqkPUm8v.js";import"./dialog-a4l45shR.js";import"./use-back-close-nm1kXfrc.js";import"./button-CaKpupBA.js";import"./index-B4LZYtsC.js";import"./index-QxvFVmGe.js";import"./index-CjaDJafc.js";import"./modal-QhG3bdOg.js";import"./app-C3mMJJJH.js";import"./icon-alert-danger-DPwE310L.js";import"./profile-card-Bxx42fjE.js";import"./chevron-right-D_31b388.js";import"./openMapTipsOverlay-MhTyzBYz.js";import"./icon-add-C34wxJYV.js";import"./logo-pinnned-BTlNSZ2c.js";import"./TravelMapGoogle-dYkqDdh0.js";import"./icon-chevron-right-BbEzz3H3.js";import"./BottomNav-CP3HxGHU.js";const{userEvent:m,within:p}=__STORYBOOK_MODULE_TEST__;function g({outcome:e="success",language:o="ko"}){return l.jsx(u,{path:"/my-page/feedback",component:d,language:o,options:{authenticated:!0,outcome:e}})}const ue={id:"ui-changes-feedback",title:"Figma 최신화/마이페이지 및 피드백/피드백 작성",component:g,parameters:{layout:"fullscreen"}},c=async({canvasElement:e})=>{const o=p(e);await m.click(await o.findByRole("button",{name:"4점"})),await m.type(o.getByRole("textbox"),"지도에서 여행을 다시 볼 수 있어 좋았어요.")},t={name:"기본 작성 폼"},n={name:"영어",args:{language:"en"}},a={name:"작성 취소 팝업",play:async e=>{await c(e),await m.click(p(e.canvasElement).getByRole("button",{name:"뒤로 가기"}))}},r={name:"전송 중",args:{outcome:"pending"},play:async e=>{await c(e),await m.click(p(e.canvasElement).getByRole("button",{name:"피드백 보내기"}))}},i={name:"전송 성공",play:r.play},s={name:"전송 실패",args:{outcome:"failure"},play:r.play};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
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
