/*
 * 사이트 설정 — 관리자가 바꾸는 값은 모두 이 파일 한 곳에 둔다.
 * 나중에 서버 API가 생기면 이 객체를 API 응답으로 바꾸면 된다.
 * [대괄호] 값은 아직 정해지지 않은 자리표시다. 실제 값으로 바꾸고 저장하면 끝이다(도구 실행 없음. 도구 폴더 README 참고).
 */
window.SITE_CONFIG = {
  // 사이트 버전. 푸터 맨 끝에 보인다(이용약관 버전과는 별개)
  version: "1.0.2",
  // 가격·배송 (원 단위, 부가세 포함)
  basePrice: 8000,
  shipping: { parcel: 3000, remote: 7000, freeOver: 25000 },

  // 직접 수령 공개 주소 (상세 주소는 게시하지 않는다)
  pickupAddress: "경기도 고양시 덕양구 충장로 152번길 39",

  // 파일·크기
  maxSizeMm: 256,
  file: { maxMB: 25, exts: ["stl", "3mf", "zip"] },

  // 접수 메일 (EmailJS). publicKey 는 대표님이 직접 입력. 비어 있거나 enabled:false 면 문의 화면이 '접수 불가'로 보인다.
  // EmailJS 화면의 Account > General 에 있는 Public Key 를 아래 따옴표 안에 넣고 enabled 를 true 로 바꾼다.
  EMAILJS: {
    publicKey: "-H1oFFC9SlSOCc_3e",
    serviceId: "service_xkg9lmk",
    templateCustomer: "template_bm86eae",
    templateOwner: "template_j605ksl",
    enabled: true
  },

  // 파일 저장 (Google Apps Script 웹 앱). 도구 폴더의 drive-upload.gs 를 배포한 뒤 나온 "웹 앱 URL"을 url 에 넣는다.
  // url 이나 EMAILJS 키가 비어 있으면 문의 화면은 '접수 불가'로 보인다(문의가 사라지지 않게).
  DRIVE: { url: "https://script.google.com/macros/s/AKfycbzaJ8RrQiR3m7Lry5jk6j_fd6siPOn6rOc3uMKG8jGXUQfOZr5r26lMwLuBzeUJimdJng/exec" },

  // 연락처 (값이 [대괄호]면 링크 대신 글자로만 보인다)
  contact: {
    email: "3dmakergoyang@gmail.com",
    phone: "0507-1465-3222",
    kakao: "https://open.kakao.com/o/ssF8saOi",
    naver: "https://talk.naver.com/ct/w2her7n?frm=mnmb&frm=nmb_detail#nafullscreen"
  },

  // 사업자 정보
  business: {
    name: "3dmaker",
    ceo: "김동은",
    regNo: "674-16-02907",
    hosting: "GitHub, Inc. (GitHub Pages)"
  },

  // 소재와 소재별 색상 (소재마다 따로 관리, enabled=false 면 고객 화면에서 숨김)
  materials: [
    {
      id: "PLA", name: "PLA", enabled: true,
      desc: "깔끔하게 나와요. 소품·피규어·시제품에 맞아요",
      colors: [
        { id: "PLA-IVORY", name: "아이보리 화이트(흰색)", hex: "#F3F0E4", enabled: true },
        { id: "PLA-CHARCOAL", name: "차콜(검은색)", hex: "#35373A", enabled: true },
        { id: "PLA-ASHGRAY", name: "애쉬그레이", hex: "#A3A6A8", enabled: true },
        { id: "PLA-DARKBLUE", name: "다크블루", hex: "#1F2F56", enabled: true }
      ]
    },
    {
      id: "PETG", name: "PETG", enabled: true,
      desc: "질기고 열에 더 강해요. 고정구·브래킷·실외 부품에 맞아요",
      colors: [
        { id: "PETG-CLEAR", name: "투명", hex: "#E4EEF2", enabled: true }
      ]
    }
  ],

  // 프리셋 3종 (기본 인필은 1% 단위 정수)
  presets: [
    { id: "STD", name: "표준", infill: 15, good: "생활용품, 소품, 시제품",
      tip: "대부분의 출력에 맞는 기본 설정이에요. 품질과 출력 시간이 고르게 맞춰져 있어요." },
    { id: "HQ", name: "고품질", infill: 15, good: "피규어, 장식품, 작은 부품",
      tip: "층을 더 얇게 쌓아 표면이 매끈하고 작은 글씨·디테일이 잘 살아요. 출력 시간이 길어져 금액이 올라갈 수 있어요." },
    { id: "STR", name: "고강도", infill: 25, good: "고정구, 브래킷, 손잡이",
      tip: "벽을 두껍게 하고 속을 더 채워 튼튼하게 뽑아요. 필라멘트를 더 써서 금액이 올라갈 수 있어요." }
  ],

  // 제작 용도와 추천 (추천 없음은 rec 를 비움)
  purposes: [
    { id: "DECOR", name: "전시·장식·피규어", rec: { material: "PLA", preset: "HQ" } },
    { id: "PROTOTYPE", name: "과제·시제품(모양 확인)", rec: { material: "PLA", preset: "STD" } },
    { id: "HOUSEHOLD", name: "생활용품·소품", rec: { material: "PLA", preset: "STD" } },
    { id: "FUNCTIONAL", name: "힘 받는 부품", rec: { material: "PETG", preset: "STR" } },
    { id: "OUTDOOR", name: "야외·욕실(햇빛·물기)", rec: { material: "PETG", preset: "STD" } },
    { id: "OTHER", name: "기타", rec: null }
  ],

  // 이벤트 (start·end 는 날짜, end 날짜 23:59까지 진행 중. showBand=상단 띠, showOnPrice=가격 화면 안내)
  events: [
    {
      id: 1, priority: 1, showBand: true, showOnPrice: true,
      title: "12월 이벤트: 당근 단골·리뷰 약속 20% 할인 + 무료배송",
      start: "2026-12-19", end: "2026-12-31",
      summary: "당근 단골을 맺고 후기를 약속한 고객 · 2026년 12월 31일까지",
      body: [
        "대상: 당근에서 3DMAKER 단골을 맺고, 출력물을 받은 뒤 당근에 후기를 남기기로 약속한 고객",
        "혜택: 출력 금액 20% 할인, 일반 택배비 3,000원 무료",
        "제주·도서산간: 상품 금액이 25,000원 미만이면 택배비 4,000원만 받아요.",
        "참여 방법: 당근에서 단골을 맺고, 문의 요청사항에 '당근 이벤트'와 당근 닉네임을 적어 주세요.",
        "후기: 출력 품질, 상담, 포장처럼 마음에 들었던 점을 사진과 함께 적어 주시면 큰 힘이 돼요.",
        "기간: 2026년 12월 31일까지 보낸 문의"
      ],
      join: "당근 이벤트",
      link: { text: "당근 단골 맺기", url: "https://www.daangn.com/kr/local-profile/1z4jp2g6sjd6/?referrer=share" }
    }
  ]
};
