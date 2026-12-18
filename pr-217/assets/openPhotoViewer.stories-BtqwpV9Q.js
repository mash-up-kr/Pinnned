import{j as u}from"./jsx-runtime-u17CrQMm.js";import{K as d}from"./index-DGbsXFXK.js";import{H as g}from"./iframe-B4Q4vNsw.js";import{o as w}from"./openPhotoViewer-Cz8Egztq.js";import"./photo.ut-M0rm76aP.js";import"./index.esm-Djswrz48.js";import{u as i}from"./session.store-BimLaQlZ.js";import"./profile-CbNlOwls.js";import"./button-CaKpupBA.js";import"./locale-context-D9wSpn-O.js";import{B as y}from"./button-cta-DlEXwd8y.js";import"./dialog-a4l45shR.js";import"./index-4Ts1bfsd.js";import"./utils-WKja2AN6.js";import"./portal-container-GTxcymUX.js";import"./preload-helper-PPVm8Dsz.js";import"./app-C3mMJJJH.js";import"./modal-QhG3bdOg.js";import"./toast-D5vaYqpa.js";import"./dropdown-menu-SURVWFK3.js";import"./createLucideIcon-Bs_pV7lQ.js";import"./index-QxvFVmGe.js";import"./index-B4LZYtsC.js";import"./index-CjaDJafc.js";import"./button-icon-VPdeUlhO.js";import"./index-CqkPUm8v.js";import"./icon-close-BoAod3vu.js";import"./icon-close-bold-Cg0z5uGY.js";import"./icon-alert-danger-DPwE310L.js";import"./chevron-right-D_31b388.js";import"./photo-B5pxqOQ9.js";import"./middleware-Djvw55xs.js";import"./icon-camera-add-DkuJsCcd.js";import"./use-back-close-nm1kXfrc.js";import"./x-j7PYsYCz.js";import"./index-CLntaS6h.js";const{userEvent:m,within:s}=__STORYBOOK_MODULE_TEST__,r={id:"storybook-photo-review",nickname:"우두머리",profileImageUrl:null};function h({own:e=!1}){return g.useEffect(()=>{const t=i.getState(),l=document.documentElement.lang;document.documentElement.lang="ko";const p=`pinnned-blocked-authors:${r.id}`;return localStorage.removeItem(p),i.getState().login(r),()=>{document.documentElement.lang=l,localStorage.removeItem(p),i.setState({currentUser:t.currentUser,isAuthenticated:t.isAuthenticated})}},[]),u.jsx(d,{children:u.jsx(y,{className:"w-auto",onClick:()=>w({photos:[{id:"preview-photo",imageUrl:"/og-image.jpg",comment:"함께 남긴 여행 기록",reportTarget:{tripId:"preview-trip"},uploader:{id:e?r.id:"storybook-other-author",nickname:e?r.nickname:"서연",profileImageUrl:null,isMe:e}}],onEdit:()=>{},onDelete:()=>{}}),children:"사진 열기"})})}const ee={id:"ui-changes-photo-menu",title:"Figma 최신화/사진 신고 및 차단/사진 더보기",component:h},c=async({canvasElement:e})=>{await m.click(s(e).getByRole("button",{name:"사진 열기"}));const t=s(e.ownerDocument.body);await m.click(await t.findByRole("button",{name:"더보기"}))},o={name:"내 기록 메뉴",args:{own:!0},play:c},n={name:"다른 사람 기록 메뉴",play:c},a={name:"차단 확인 팝업",play:async e=>{await c(e);const t=s(e.canvasElement.ownerDocument.body);await m.click(await t.findByRole("menuitem",{name:"차단하기"}))}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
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
