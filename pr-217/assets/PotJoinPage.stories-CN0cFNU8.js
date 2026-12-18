import{j as n}from"./jsx-runtime-u17CrQMm.js";import{a as p,P as s}from"./app-preview-BABQilFz.js";import{P as c}from"./PotJoinPage-7fR_EJSe.js";import"./iframe-DhOv8FoX.js";import"./preload-helper-PPVm8Dsz.js";import"./QueryClientProvider-GYFP-0Zj.js";import"./RouterProvider-iiLTCVVb.js";import"./index-DeirKNea.js";import"./index-cDib1aEh.js";import"./index-BSJ3d5uW.js";import"./index-3adMEn9W.js";import"./locale-context-Bh-5emvO.js";import"./icon-zzz-CztlOqKl.js";import"./photo.ut-D7Yj8WvA.js";import"./photo-B5pxqOQ9.js";import"./index.esm-BibNv6Rj.js";import"./session.store-p2ijH0uO.js";import"./middleware-Djvw55xs.js";import"./profile-BDpik7Ld.js";import"./icon-camera-add-DkuJsCcd.js";import"./utils-WKja2AN6.js";import"./guards-CTwH69xj.js";import"./pot.store-C37JplRO.js";import"./region-name-context-CU6QLf65.js";import"./TicketPrintStage-BuRp93aU.js";import"./app-splash-DUoud1wk.js";import"./mobile-layout-Cogd4OYc.js";import"./header-2mGPzhl9.js";import"./x-ndDm4xy3.js";import"./createLucideIcon-DOMBxj8v.js";import"./arrow-left-BBLpQIqY.js";import"./toast-DGNeHy9C.js";import"./portal-container-CE0wjjLk.js";import"./button-cta-DlEXwd8y.js";import"./index-CqkPUm8v.js";import"./dialog-CAqiDsPr.js";import"./use-back-close-B4mWF_0H.js";import"./button-BGKnmB6V.js";import"./index-B0ufk10O.js";import"./index-mpc1t2KK.js";import"./index-BonXDEjW.js";import"./modal-pfiaUnH9.js";import"./app-C3mMJJJH.js";import"./icon-alert-danger-DPwE310L.js";import"./profile-card-wiPJv1c7.js";import"./chevron-right-B3N6enSL.js";import"./openMapTipsOverlay-dRiNB4Qn.js";import"./icon-add-C34wxJYV.js";import"./logo-pinnned-BTlNSZ2c.js";import"./TravelMapGoogle-BylDKI7L.js";import"./icon-chevron-right-BbEzz3H3.js";import"./BottomNav-0MYe9xug.js";import"./button-icon-VPdeUlhO.js";import"./number-code-CZ4e663D.js";const{userEvent:u,within:l}=__STORYBOOK_MODULE_TEST__;function d(){return n.jsx(c,{initialCode:s})}function g({count:i=1,pending:a=!1,locale:m="ko"}){return n.jsx(p,{path:"/pot-join",component:d,language:m,options:{authenticated:!0,members:i,pendingJoin:a}})}const Er={id:"ui-changes-ticket",title:"Figma 최신화/팟 초대 및 티켓/참여 확인 티켓",component:g,parameters:{layout:"fullscreen"}},r={name:"한 명 및 QR"},t={name:"여러 명과 하단 여백",args:{count:4}},o={name:"참여 중",args:{count:4,pending:!0},play:async({canvasElement:i})=>{await u.click(await l(i).findByRole("button",{name:"맞아요"}))}},e={name:"영어",args:{count:4,locale:"en"}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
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
