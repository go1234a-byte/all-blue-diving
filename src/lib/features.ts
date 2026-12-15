import { Capacitor } from "@capacitor/core";

/**
 * 채팅 기능(하단 채팅 탭, 투어 그룹채팅, 강사 이의제기 채팅, 고객센터 챗봇 말풍선) 사용 여부.
 * 토스페이먼츠 입점 심사(2026-12-15): "홈페이지 내 채팅 기능은 입점 불가" → 웹(allbluedive.com)에서는 끄고,
 * 스토어 앱(iOS·Android)에서만 켠다. 투어 대시보드·일정·참가자·정산 화면은 웹에서도 그대로 쓴다.
 */
export const CHAT_ENABLED = Capacitor.isNativePlatform();
