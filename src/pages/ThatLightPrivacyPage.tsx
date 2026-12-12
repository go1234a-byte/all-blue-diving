import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BUSINESS_INFO } from "@/lib/businessInfo";

// Separate legal document for the "그날의 빛" vintage camera iOS/Android app — a different product
// from the ALL BLUE tour-booking service PrivacyPage.tsx describes (no accounts, no server, photos
// stay on the device), following the same pattern as DiveComputerPrivacyPage.tsx: same company and
// contact fields from BUSINESS_INFO, a body that describes only what this app actually handles.
const EFFECTIVE_DATE = "2026-12-12";
const SERVICE_NAME = "그날의 빛";

const ThatLightPrivacyPage = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          홈으로
        </Link>

        <h1 className="mb-2 text-2xl font-bold text-foreground">
          {SERVICE_NAME} 개인정보처리방침
        </h1>
        <p className="mb-8 text-sm text-muted-foreground">시행일: {EFFECTIVE_DATE}</p>

        <div className="space-y-8 text-sm leading-relaxed text-foreground">
          <section>
            <p>
              {BUSINESS_INFO.companyName}(이하 "회사")는 iOS·Android용 빈티지 카메라 애플리케이션
              "{SERVICE_NAME}"(이하 "앱")을 제공합니다. 앱은 회원가입, 로그인 등 어떠한 계정 기능도 두지
              않으며, 회사의 서버로 이용자 데이터를 전송하지 않습니다. 아래는 앱이 실제로 다루는 정보의
              전부입니다.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">1. 기기 권한과 사용 목적</h2>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                <span className="font-medium">카메라(필수)</span> — 사진·영상 촬영과 실시간 미리보기에만
                사용합니다.
              </li>
              <li>
                <span className="font-medium">마이크(선택)</span> — 영상 촬영 시 소리를 함께 녹음하기 위해서만
                사용합니다. 거부하면 소리 없이 녹화됩니다.
              </li>
              <li>
                <span className="font-medium">사진 보관함 추가(선택)</span> — 찍은 사진·영상을 기기의 사진 앱에
                저장하기 위해서만 사용합니다. 거부하면 앱 안 갤러리에만 보관됩니다.
              </li>
            </ol>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">2. 기기 안에만 저장되는 정보</h2>
            <p className="mb-2">
              아래 정보는 전부 이용자의 기기 안 앱 전용 공간에만 저장되며, 회사 서버로 전송되지 않습니다.
            </p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>촬영한 사진·영상 파일과 촬영 정보(촬영 시각, 고른 가상 카메라, 화면 비율, 날짜 스탬프 설정)</li>
              <li>앱 설정(날짜 스탬프 형식, 저장 방식, 셔터 소리, 마지막으로 고른 카메라 등)</li>
            </ol>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">3. 결제</h2>
            <p>
              프리미엄(평생 이용권) 구매는 Apple App Store 또는 Google Play 결제 시스템으로 처리됩니다.
              회사는 카드번호 등 결제 정보를 받지 않으며, 앱은 구매 여부 확인을 위해 스토어가 제공하는 구매
              상태만 기기에서 사용합니다.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">4. 제3자 제공 및 외부 전송</h2>
            <p>
              회사는 앱을 통해 수집·생성되는 어떠한 정보도 제3자에게 제공하거나 외부 서버로 전송하지
              않습니다. 앱은 광고 SDK, 분석 도구, 크래시 리포팅 등 외부 데이터 수집 도구를 포함하지
              않습니다. 이용자가 "공유"를 누르면 운영체제 공유 화면을 통해 이용자가 고른 앱으로 파일이
              전달되며, 이후 처리는 해당 앱의 방침을 따릅니다.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">5. 정보의 보유 기간 및 삭제</h2>
            <p>
              모든 정보는 이용자의 기기에만 저장되므로, 앱을 삭제(제거)하면 함께 삭제됩니다. 앱 안
              갤러리에서도 사진·영상을 직접 삭제할 수 있습니다. 기기 사진 앱에 저장한 사본은 이용자가 직접
              지울 때까지 남습니다. 회사는 별도로 이 정보를 보관하지 않으므로 회사에 삭제를 요청할 필요가
              없습니다.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">6. 아동의 개인정보</h2>
            <p>앱은 아동을 포함한 어떠한 이용자의 개인정보도 회사 서버로 수집하지 않습니다.</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">7. 개인정보 보호책임자</h2>
            <p>성명: {BUSINESS_INFO.officerName}</p>
            <p>직책: {BUSINESS_INFO.officerPosition}</p>
            <p>이메일: {BUSINESS_INFO.email}</p>
            <p>연락처: {BUSINESS_INFO.phone}</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">8. 개인정보처리방침의 변경</h2>
            <p>이 방침을 개정하는 경우 앱의 스토어 등록 정보 또는 본 페이지를 통해 고지합니다.</p>
          </section>

          <section className="border-t border-border pt-6">
            <p>이 개인정보처리방침은 {EFFECTIVE_DATE}부터 시행합니다.</p>
          </section>

          <section className="border-t border-border pt-6 text-muted-foreground">
            <p>상호: {BUSINESS_INFO.companyName}</p>
            <p>대표자: {BUSINESS_INFO.ceoName}</p>
            <p>주소: {BUSINESS_INFO.address}</p>
            <p>이메일: {BUSINESS_INFO.email}</p>
            <p>고객센터: {BUSINESS_INFO.phone}</p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default ThatLightPrivacyPage;
