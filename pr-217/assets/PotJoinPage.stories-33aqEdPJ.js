import{j as n}from"./jsx-runtime-u17CrQMm.js";import{a as p,P as s}from"./app-preview-CIX3uTw3.js";import{P as c}from"./PotJoinPage-DCGpbF4Z.js";import"./iframe-B4Q4vNsw.js";import"./preload-helper-PPVm8Dsz.js";import"./QueryClientProvider-CFqZEbPz.js";import"./RouterProvider-CgFzbvqu.js";import"./index-4Ts1bfsd.js";import"./index-CLntaS6h.js";import"./index-DWWbm6uO.js";import"./index-DGbsXFXK.js";import"./locale-context-D9wSpn-O.js";import"./icon-zzz-CztlOqKl.js";import"./photo.ut-M0rm76aP.js";import"./photo-B5pxqOQ9.js";import"./index.esm-Djswrz48.js";import"./session.store-BimLaQlZ.js";import"./middleware-Djvw55xs.js";import"./profile-CbNlOwls.js";import"./icon-camera-add-DkuJsCcd.js";import"./utils-WKja2AN6.js";import"./guards-BoAhyh34.js";import"./pot.store-BX7SUtMM.js";import"./region-name-context-BrOWwFUJ.js";import"./TicketPrintStage-BfIQR5pl.js";import"./app-splash-CBfgHpqL.js";import"./mobile-layout-Cogd4OYc.js";import"./header-Bqqw7f3y.js";import"./x-j7PYsYCz.js";import"./createLucideIcon-Bs_pV7lQ.js";import"./arrow-left-DW5hKvg6.js";import"./toast-D5vaYqpa.js";import"./portal-container-GTxcymUX.js";import"./button-cta-DlEXwd8y.js";import"./index-CqkPUm8v.js";import"./dialog-a4l45shR.js";import"./use-back-close-nm1kXfrc.js";import"./button-CaKpupBA.js";import"./index-B4LZYtsC.js";import"./index-QxvFVmGe.js";import"./index-CjaDJafc.js";import"./modal-QhG3bdOg.js";import"./app-C3mMJJJH.js";import"./icon-alert-danger-DPwE310L.js";import"./profile-card-Bxx42fjE.js";import"./chevron-right-D_31b388.js";import"./openMapTipsOverlay-MhTyzBYz.js";import"./icon-add-C34wxJYV.js";import"./logo-pinnned-BTlNSZ2c.js";import"./TravelMapGoogle-dYkqDdh0.js";import"./icon-chevron-right-BbEzz3H3.js";import"./BottomNav-CP3HxGHU.js";import"./button-icon-VPdeUlhO.js";import"./number-code-Bo7kuK8F.js";const{userEvent:u,within:l}=__STORYBOOK_MODULE_TEST__;function d(){return n.jsx(c,{initialCode:s})}function g({count:i=1,pending:a=!1,locale:m="ko"}){return n.jsx(p,{path:"/pot-join",component:d,language:m,options:{authenticated:!0,members:i,pendingJoin:a}})}const Er={id:"ui-changes-ticket",title:"Figma 최신화/팟 초대 및 티켓/참여 확인 티켓",component:g,parameters:{layout:"fullscreen"}},r={name:"한 명 및 QR"},t={name:"여러 명과 하단 여백",args:{count:4}},o={name:"참여 중",args:{count:4,pending:!0},play:async({canvasElement:i})=>{await u.click(await l(i).findByRole("button",{name:"맞아요"}))}},e={name:"영어",args:{count:4,locale:"en"}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  name: "한 명 및 QR"
}`,...r.parameters?.docs?.source},description:{story:"2026-11-01~12-12 · #165 #189 #205. Figma 2588-37965.",...r.parameters?.docs?.description}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  name: "여러 명과 하단 여백",
  args: {
    count: 4
  }
}`,...t.parameters?.docs?.source},description:{story:"뷰포트 높이를 줄이면 제목과 하단 CTA 사이에 맞춰 티켓이 축소된다.",...t.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  name: "참여 중",
  args: {
    count: 4,
    pending: true
  },
  play: async ({
    canvasElement
  }) => {
    await userEvent.click(await within(canvasElement).findByRole("button", {
      name: "맞아요"
    }));
  }
}`,...o.parameters?.docs?.source}}};e.parameters={...e.parameters,docs:{...e.parameters?.docs,source:{originalSource:`{
  name: "영어",
  args: {
    count: 4,
    locale: "en"
  }
}`,...e.parameters?.docs?.source}}};const Pr=["Single","Multiple","Pending","English"];export{e as English,t as Multiple,o as Pending,r as Single,Pr as __namedExportsOrder,Er as default};
