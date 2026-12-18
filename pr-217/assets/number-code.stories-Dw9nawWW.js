import{j as e}from"./jsx-runtime-u17CrQMm.js";import{H as m}from"./iframe-DhOv8FoX.js";import{N as r}from"./number-code-CZ4e663D.js";import"./preload-helper-PPVm8Dsz.js";import"./locale-context-Bh-5emvO.js";import"./utils-WKja2AN6.js";const N={component:r,tags:["autodocs"],parameters:{docs:{description:{component:"NumberCode (Figma NumberCode v1.0.0). 초대코드 입력용 숫자 코드 인풋 — 한 자리씩 박스에 입력, 붙여넣기 지원. 셀 최대 48×60 · radius 12, 포커스 시 stroke-neutral-bold 테두리, 에러 시 stroke-danger-solid 테두리. 좁은 폭에서는 셀 폭만 균등하게 줄어듭니다."}}},argTypes:{length:{control:{type:"number",min:4,max:8},description:"박스 수 (기본 6)"},value:{control:"text"},error:{control:"boolean",description:"에러 테두리 노출"}}};function u({length:i=6}){const[p,g]=m.useState("");return e.jsx(r,{length:i,value:p,onChange:g})}const a={render:()=>e.jsx(u,{})},o={render:()=>e.jsx(u,{length:4})},s={render:()=>e.jsx(r,{length:6,value:"123456",onChange:()=>{}})},t={render:()=>{const[i,p]=m.useState("");return e.jsx(r,{mode:"alphanumeric",value:i,onChange:p})}},n={render:()=>e.jsx(r,{length:6,value:"121ha1",readOnly:!0})},d={render:()=>e.jsx(r,{mode:"alphanumeric",value:"abc123",disabled:!0})},c={render:()=>e.jsx("div",{className:"w-[288px]",children:e.jsx(r,{length:6,value:"121ha1",readOnly:!0})})},l={name:"Error",render:()=>e.jsxs("div",{className:"flex flex-col gap-4",children:[e.jsx(r,{length:6,value:"",error:!0,onChange:()=>{}}),e.jsx(r,{length:6,value:"123456",error:!0,onChange:()=>{}})]})};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  render: () => <Controlled />
}`,...a.parameters?.docs?.source},description:{story:"기본 6자리 초대코드 입력 (Empty). 클릭하면 Focused 테두리.",...a.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  render: () => <Controlled length={4} />
}`,...o.parameters?.docs?.source},description:{story:"4자리 입력 예시.",...o.parameters?.docs?.description}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  render: () => <NumberCode length={6} value="123456" onChange={() => {}} />
}`,...s.parameters?.docs?.source},description:{story:"값이 채워진 상태 (Filled).",...s.parameters?.docs?.description}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  render: () => {
    const [value, setValue] = React.useState("");
    return <NumberCode mode="alphanumeric" value={value} onChange={setValue} />;
  }
}`,...t.parameters?.docs?.source},description:{story:"영문 소문자+숫자 조합 입력 (여행팟 초대코드).",...t.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  render: () => <NumberCode length={6} value="121ha1" readOnly />
}`,...n.parameters?.docs?.source},description:{story:"발급된 코드 표시용 읽기 전용 (여행팟 생성 완료 모달).",...n.parameters?.docs?.description}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  render: () => <NumberCode mode="alphanumeric" value="abc123" disabled />
}`,...d.parameters?.docs?.source},description:{story:"조회 중에는 코드가 바뀌지 않는다.",...d.parameters?.docs?.description}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  render: () => <div className="w-[288px]">
      <NumberCode length={6} value="121ha1" readOnly />
    </div>
}`,...c.parameters?.docs?.source},description:{story:"320px 기기에서 좌우 16px 여백 안에 들어가는 좁은 폭 예시.",...c.parameters?.docs?.description}}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  name: "Error",
  render: () => <div className="flex flex-col gap-4">
      <NumberCode length={6} value="" error onChange={() => {}} />
      <NumberCode length={6} value="123456" error onChange={() => {}} />
    </div>
}`,...l.parameters?.docs?.source},description:{story:"에러 상태 (Empty / Filled) — 포커스 중에도 danger 테두리 유지.",...l.parameters?.docs?.description}}};const j=["Default","FourDigits","Filled","Alphanumeric","ReadOnly","Disabled","NarrowWidth","ErrorState"];export{t as Alphanumeric,a as Default,d as Disabled,l as ErrorState,s as Filled,o as FourDigits,c as NarrowWidth,n as ReadOnly,j as __namedExportsOrder,N as default};
