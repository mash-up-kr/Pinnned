import{j as u}from"./jsx-runtime-u17CrQMm.js";import{K as d}from"./index-3adMEn9W.js";import{H as g}from"./iframe-DhOv8FoX.js";import{o as w}from"./openPhotoViewer-DPC1vvGy.js";import"./photo.ut-D7Yj8WvA.js";import"./index.esm-BibNv6Rj.js";import{u as i}from"./session.store-p2ijH0uO.js";import"./profile-BDpik7Ld.js";import"./button-BGKnmB6V.js";import"./locale-context-Bh-5emvO.js";import{B as y}from"./button-cta-DlEXwd8y.js";import"./dialog-CAqiDsPr.js";import"./index-DeirKNea.js";import"./utils-WKja2AN6.js";import"./portal-container-CE0wjjLk.js";import"./preload-helper-PPVm8Dsz.js";import"./app-C3mMJJJH.js";import"./modal-pfiaUnH9.js";import"./toast-DGNeHy9C.js";import"./dropdown-menu-BXJI4vg5.js";import"./createLucideIcon-DOMBxj8v.js";import"./index-mpc1t2KK.js";import"./index-B0ufk10O.js";import"./index-BonXDEjW.js";import"./button-icon-VPdeUlhO.js";import"./index-CqkPUm8v.js";import"./icon-close-BoAod3vu.js";import"./icon-close-bold-Cg0z5uGY.js";import"./icon-alert-danger-DPwE310L.js";import"./chevron-right-B3N6enSL.js";import"./photo-B5pxqOQ9.js";import"./middleware-Djvw55xs.js";import"./icon-camera-add-DkuJsCcd.js";import"./use-back-close-B4mWF_0H.js";import"./x-ndDm4xy3.js";import"./index-cDib1aEh.js";const{userEvent:m,within:s}=__STORYBOOK_MODULE_TEST__,r={id:"storybook-photo-review",nickname:"우두머리",profileImageUrl:null};function h({own:e=!1}){return g.useEffect(()=>{const t=i.getState(),l=document.documentElement.lang;document.documentElement.lang="ko";const p=`pinnned-blocked-authors:${r.id}`;return localStorage.removeItem(p),i.getState().login(r),()=>{document.documentElement.lang=l,localStorage.removeItem(p),i.setState({currentUser:t.currentUser,isAuthenticated:t.isAuthenticated})}},[]),u.jsx(d,{children:u.jsx(y,{className:"w-auto",onClick:()=>w({photos:[{id:"preview-photo",imageUrl:"/og-image.jpg",comment:"함께 남긴 여행 기록",reportTarget:{tripId:"preview-trip"},uploader:{id:e?r.id:"storybook-other-author",nickname:e?r.nickname:"서연",profileImageUrl:null,isMe:e}}],onEdit:()=>{},onDelete:()=>{}}),children:"사진 열기"})})}const ee={id:"ui-changes-photo-menu",title:"Figma 최신화/사진 신고 및 차단/사진 더보기",component:h},c=async({canvasElement:e})=>{await m.click(s(e).getByRole("button",{name:"사진 열기"}));const t=s(e.ownerDocument.body);await m.click(await t.findByRole("button",{name:"더보기"}))},o={name:"내 기록 메뉴",args:{own:!0},play:c},n={name:"다른 사람 기록 메뉴",play:c},a={name:"차단 확인 팝업",play:async e=>{await c(e);const t=s(e.canvasElement.ownerDocument.body);await m.click(await t.findByRole("menuitem",{name:"차단하기"}))}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  name: "내 기록 메뉴",
  args: {
    own: true
  },
  play: openMenu
}`,...o.parameters?.docs?.source},description:{story:"2026-11-06 · #168. 본인 사진은 수정·삭제를 표시한다.",...o.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  name: "다른 사람 기록 메뉴",
  play: openMenu
}`,...n.parameters?.docs?.source}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  name: "차단 확인 팝업",
  play: async context => {
    await openMenu(context);
    const screen = within(context.canvasElement.ownerDocument.body);
    await userEvent.click(await screen.findByRole("menuitem", {
      name: "차단하기"
    }));
  }
}`,...a.parameters?.docs?.source}}};const te=["Own","Other","Block"];export{a as Block,n as Other,o as Own,te as __namedExportsOrder,ee as default};
