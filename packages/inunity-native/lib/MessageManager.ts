import WebView from "react-native-webview";
import AuthManager from "./AuthManager";
import { Ref, RefObject } from "react";
import { Message, MessageEventType } from "message-type/message-type";
import safeJsonParse from "message-type/safeParseJson";
// import { Message, MessageEventType } from "@/packages/message-type/message-type";

export const handleMessage = (
  message: Message,
  handlers: Record<string, () => void>
) => {

  switch (message.event) {
    // case MessageEventType.Login: {
    //         AuthManager.saveCredential(message.value as string);
      
    //   break;
    // }
  }
  handlers[message.event]?.();
};

/**
 * 웹뷰에서 받은 문자열을 Message로 파싱합니다.
 * JSON이 아니거나 event 필드가 없는 메시지는 null을 반환해, 모르는 메시지가 와도 앱이 죽지 않게 합니다.
 */
export const parseMessage = (messageText: string): Message | null => {
  const parsed = safeJsonParse<Message>(messageText);
  if (
    parsed === null ||
    typeof parsed !== "object" ||
    typeof parsed.event !== "string"
  ) {
    console.warn("[MessageManager] 알 수 없는 메시지를 무시합니다:", messageText);
    return null;
  }
  return parsed;
};

export const useMessageManager = (webView: WebView) => {
  const sendMessage = (message: Message) => {
    webView.postMessage(JSON.stringify(message));
  };
  return {sendMessage}

}