---
title: 한글 검색에서 강조 위치가 밀리는 이유
date: 2026-12-04
tags: [한글·유니코드, 검색]
summary: 화면에는 똑같은 ‘가’가 왜 다른 길이를 갖는지, 짧은 문자열로 확인해 본다.
---
## 같은 글자, 다른 길이

‘가’는 완성된 한 음절로도, 초성과 중성의 조합으로도 표현할 수 있다. 브라우저는 두 문자열을 거의 똑같이 그리지만 자바스크립트에서 측정한 길이는 다르다.

~~~js
const composed = "가";
const decomposed = composed.normalize("NFD");

console.log(composed.length);   // 1
console.log(decomposed.length); // 2
~~~

## 검색 위치를 어디에 적용할까

분해된 ‘가’ 뒤에 ‘나다’를 붙인 뒤, 전체 문장을 NFC로 정규화해 ‘나’를 찾으면 위치는 1이다. 그런데 원본에서 1번째 인덱스는 아직 ‘가’의 중성이다. 검색한 문자열과 화면에 잘라 보여줄 문자열이 달라서 생기는 문제다.

~~~js
const original = "가".normalize("NFD") + "나다";
const display = original.normalize("NFC");
const start = display.indexOf("나");

console.log(display.slice(start, start + 1)); // 나
~~~

## 표시할 텍스트를 먼저 정하기

일반 텍스트 검색이라면 표시할 문자열과 검색어를 먼저 NFC로 맞추고, 그 문자열에서 찾은 범위를 그대로 강조한다. 원본 파일의 바이트 위치까지 보존해야 하는 편집기라면 정규화된 위치와 원본 위치를 연결하는 표가 별도로 필요하다.
