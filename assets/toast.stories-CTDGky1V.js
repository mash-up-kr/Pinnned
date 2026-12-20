import{j as e}from"./jsx-runtime-u17CrQMm.js";import{K as u}from"./index-D20YbUqv.js";import{B as s}from"./button-DvYVB8hD.js";import{B as h}from"./button-cta-4g77ob-u.js";import{s as r}from"./toast-W1mTnqg3.js";import"./iframe-DhqH6cXA.js";import"./preload-helper-PPVm8Dsz.js";import"./index-CqkPUm8v.js";import"./utils-WKja2AN6.js";import"./index-igIr8rf4.js";import"./index-BgqYV2oM.js";import"./index-D4E7BBBK.js";import"./portal-container-Dr0dZcFG.js";const A={tags:["autodocs"],decorators:[l=>e.jsx(u,{children:e.jsx("div",{className:"relative h-32",children:e.jsx(l,{})})})],parameters:{docs:{description:{component:"화면 하단에 잠깐 표시되는 알림 (Figma Toast v1.0.0). `showToast()` 명령형 호출, 기본 3초 후 자동 dismiss. 흰 pill · bg-neutral-weak · 라벨 fg-neutral-bold, 선택적 아이콘 — alert(빨간 !)/alert-neutral(검정 !)/check(파란 ✓)/check-neutral(검정 ✓)."},story:{inline:!1,height:"200px"}}}},o={render:()=>e.jsx(s,{onClick:()=>r({message:"초대코드를 복사했어요"}),children:"토스트 표시"})},t={render:()=>e.jsx(s,{onClick:()=>r({message:"입력값을 다시 확인해 주세요",icon:"alert"}),children:"에러 토스트"})},n={render:()=>e.jsx(s,{onClick:()=>r({message:"이미 참여중인 여행팟이에요",icon:"alert-neutral"}),children:"안내 토스트"})},a={render:()=>e.jsx(s,{onClick:()=>r({message:"프로필 수정이 완료됐어요.",icon:"check"}),children:"완료 토스트"})},c={render:()=>e.jsx(s,{onClick:()=>r({message:"로그아웃이 완료됐어요.",icon:"check-neutral"}),children:"완료 안내 토스트"})},i={render:()=>e.jsx(s,{onClick:()=>r({message:"5초 동안 표시됩니다.",duration:5e3}),children:"5초 토스트"})},m={render:()=>e.jsx(s,{onClick:()=>r({message:"사진을 불러오지 못했어요. 인터넷 연결 상태를 확인하고 다시 시도해 주세요.",icon:"alert"}),children:"긴 오류 안내"})},d={render:()=>e.jsx("div",{"data-toast-anchor":!0,className:"fixed inset-x-0 bottom-0 flex flex-col gap-3 px-4 pb-[34px]",children:e.jsx(h,{onClick:()=>r({message:"버튼 위에 떠요"}),children:"토스트 표시"})})},p={render:()=>e.jsx(s,{onClick:()=>{r({message:"첫 번째 안내예요"}),r({message:"첫 번째 안내예요"}),r({message:"두 번째 안내예요",icon:"alert"})},children:"중복은 합치고 순서대로 표시"})};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  render: () => <Button onClick={() => showToast({
    message: "초대코드를 복사했어요"
  })}>
      토스트 표시
    </Button>
}`,...o.parameters?.docs?.source},description:{story:"기본 (아이콘 없음).",...o.parameters?.docs?.description}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  render: () => <Button onClick={() => showToast({
    message: "입력값을 다시 확인해 주세요",
    icon: "alert"
  })}>
      에러 토스트
    </Button>
}`,...t.parameters?.docs?.source},description:{story:"에러 알림 아이콘 (빨간 !).",...t.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  render: () => <Button onClick={() => showToast({
    message: "이미 참여중인 여행팟이에요",
    icon: "alert-neutral"
  })}>
      안내 토스트
    </Button>
}`,...n.parameters?.docs?.source},description:{story:"안내 알림 아이콘 (검정 !) — 이미 참여중인 팟 안내 등.",...n.parameters?.docs?.description}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  render: () => <Button onClick={() => showToast({
    message: "프로필 수정이 완료됐어요.",
    icon: "check"
  })}>
      완료 토스트
    </Button>
}`,...a.parameters?.docs?.source},description:{story:"완료 체크 아이콘 (파란 ✓) — 프로필 수정 완료 등.",...a.parameters?.docs?.description}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  render: () => <Button onClick={() => showToast({
    message: "로그아웃이 완료됐어요.",
    icon: "check-neutral"
  })}>
      완료 안내 토스트
    </Button>
}`,...c.parameters?.docs?.source},description:{story:"완료 안내 체크 아이콘 (검정 ✓) — 로그아웃·계정 삭제 완료 등 스플래시 위 토스트.",...c.parameters?.docs?.description}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  render: () => <Button onClick={() => showToast({
    message: "5초 동안 표시됩니다.",
    duration: 5000
  })}>
      5초 토스트
    </Button>
}`,...i.parameters?.docs?.source},description:{story:"duration 조절. 기본 3초, 여기선 5초.",...i.parameters?.docs?.description}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  render: () => <Button onClick={() => showToast({
    message: "사진을 불러오지 못했어요. 인터넷 연결 상태를 확인하고 다시 시도해 주세요.",
    icon: "alert"
  })}>
      긴 오류 안내
    </Button>
}`,...m.parameters?.docs?.source}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  render: () => <div data-toast-anchor className="fixed inset-x-0 bottom-0 flex flex-col gap-3 px-4 pb-[34px]">
      <ButtonCta onClick={() => showToast({
      message: "버튼 위에 떠요"
    })}>
        토스트 표시
      </ButtonCta>
    </div>
}`,...d.parameters?.docs?.source},description:{story:"하단 고정 버튼(`data-toast-anchor`)이 있으면 그 상단에서 18px 위에 뜬다.",...d.parameters?.docs?.description}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  render: () => <Button onClick={() => {
    showToast({
      message: "첫 번째 안내예요"
    });
    showToast({
      message: "첫 번째 안내예요"
    });
    showToast({
      message: "두 번째 안내예요",
      icon: "alert"
    });
  }}>
      중복은 합치고 순서대로 표시
    </Button>
}`,...p.parameters?.docs?.source}}};const I=["Default","WithAlertIcon","WithNeutralAlertIcon","WithCheckIcon","WithNeutralCheckIcon","CustomDuration","LongError","AboveBottomActions","ConsecutiveMessages"];export{d as AboveBottomActions,p as ConsecutiveMessages,i as CustomDuration,o as Default,m as LongError,t as WithAlertIcon,a as WithCheckIcon,n as WithNeutralAlertIcon,c as WithNeutralCheckIcon,I as __namedExportsOrder,A as default};
