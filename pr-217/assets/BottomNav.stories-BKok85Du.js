import{j as e}from"./jsx-runtime-u17CrQMm.js";import{B as a}from"./BottomNav-0MYe9xug.js";import"./utils-WKja2AN6.js";import"./locale-context-Bh-5emvO.js";import"./iframe-DhOv8FoX.js";import"./preload-helper-PPVm8Dsz.js";const l={component:a,title:"Widgets/BottomNav",tags:["autodocs"],parameters:{layout:"fullscreen",docs:{description:{component:"지도 메인 하단 내비게이션 (시안 1745-38063). 어두운 필 바 + 중앙 지구본(시안 2632-37387), 좌측 여행 앨범 / 우측 마이페이지. 이동 동작은 페이지에서 주입."}}}},t={render:()=>e.jsx("div",{className:"flex h-60 items-end justify-center bg-blue-200 pb-8",children:e.jsx(a,{})})},r={render:()=>e.jsx("div",{className:"flex h-60 items-end justify-center bg-bg-neutral-subtle pb-8",children:e.jsx(a,{active:"album",onGlobeClick:()=>{}})})},s={render:()=>e.jsx("div",{className:"flex h-60 items-end justify-center bg-bg-neutral-subtle pb-8",children:e.jsx(a,{active:"my-page",onGlobeClick:()=>{}})})};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  render: () => <div className="flex h-60 items-end justify-center bg-blue-200 pb-8">
      <BottomNav />
    </div>
}`,...t.parameters?.docs?.source},description:{story:"지도 위에 뜨는 요소라 지도 느낌의 backdrop 위에 배치.",...t.parameters?.docs?.description}}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  render: () => <div className="flex h-60 items-end justify-center bg-bg-neutral-subtle pb-8">
      <BottomNav active="album" onGlobeClick={() => {}} />
    </div>
}`,...r.parameters?.docs?.source},description:{story:"여행 앨범 페이지(시안 1846-3645) — 앨범 탭 활성, 지구본 클릭 시 지도로 이동.",...r.parameters?.docs?.description}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  render: () => <div className="flex h-60 items-end justify-center bg-bg-neutral-subtle pb-8">
      <BottomNav active="my-page" onGlobeClick={() => {}} />
    </div>
}`,...s.parameters?.docs?.source},description:{story:"마이페이지(시안 3065-17083) — 마이페이지 탭 활성, 지구본 클릭 시 지도로 이동.",...s.parameters?.docs?.description}}};const p=["Default","AlbumActive","MyPageActive"];export{r as AlbumActive,t as Default,s as MyPageActive,p as __namedExportsOrder,l as default};
