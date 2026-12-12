import{j as n}from"./jsx-runtime-u17CrQMm.js";import{H as d}from"./iframe-B29u03Y8.js";import{C as c}from"./calendar-ZQj5thnu.js";import{L as i}from"./locale-context-DayUXx1k.js";import"./preload-helper-PPVm8Dsz.js";import"./utils-WKja2AN6.js";import"./createLucideIcon-BUlC9BnT.js";import"./chevron-right-D20BrKtP.js";const f={component:c,parameters:{layout:"centered",docs:{description:{component:"react-day-picker 기반 날짜 선택 캘린더 (Figma Date Picker v1.0.0). 한국어·월요일 시작, 오늘은 무채색 원·선택만 브랜드 컬러 원. 항상 6주 고정 렌더(fixedWeeks)로 달 이동 시 높이가 흔들리지 않는다."}}}},o={decorators:[e=>n.jsx(i.Provider,{value:"en",children:n.jsx(e,{})})],args:{defaultMonth:new Date(2026,6,1)}},r={render:()=>{const[e,t]=d.useState();return n.jsx(c,{mode:"single",selected:e,onSelect:t})}},a={render:()=>{const[e,t]=d.useState(new Date(2026,6,9));return n.jsx(c,{mode:"single",month:new Date(2026,6,1),selected:e,onSelect:t})}},s={render:()=>{const[e,t]=d.useState();return n.jsx(c,{mode:"single",selected:e,onSelect:t,disabled:{after:new Date}})}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  decorators: [Story => <LocaleContext.Provider value="en">
        <Story />
      </LocaleContext.Provider>],
  args: {
    defaultMonth: new Date(2026, 6, 1)
  }
}`,...o.parameters?.docs?.source}}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  render: () => {
    const [date, setDate] = React.useState<Date>();
    return <Calendar mode="single" selected={date} onSelect={setDate} />;
  }
}`,...r.parameters?.docs?.source},description:{story:"단일 날짜 선택.",...r.parameters?.docs?.description}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  render: () => {
    const [date, setDate] = React.useState<Date | undefined>(new Date(2026, 6, 9));
    return <Calendar mode="single" month={new Date(2026, 6, 1)} selected={date} onSelect={setDate} />;
  }
}`,...a.parameters?.docs?.source},description:{story:"특정 날짜가 선택된 상태.",...a.parameters?.docs?.description}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  render: () => {
    const [date, setDate] = React.useState<Date>();
    return <Calendar mode="single" selected={date} onSelect={setDate} disabled={{
      after: new Date()
    }} />;
  }
}`,...s.parameters?.docs?.source},description:{story:"다녀온 날짜 선택 — 오늘 이후는 비활성화 (여행 기록·사진 업로드 플로우).",...s.parameters?.docs?.description}}};const y=["English","Single","Preselected","PastOnly"];export{o as English,s as PastOnly,a as Preselected,r as Single,y as __namedExportsOrder,f as default};
