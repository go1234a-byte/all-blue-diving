import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BUSINESS_INFO } from "@/lib/businessInfo";

// Terms of use for the "그날의 빛" vintage camera app — a separate product from the ALL BLUE
// tour-booking service TermsPage.tsx covers. Same company fields from BUSINESS_INFO; the body
// covers only this app (no accounts, photos stay on the device, one-time lifetime purchase).
const EFFECTIVE_DATE = "2026-12-12";
const SERVICE_NAME = "그날의 빛";

const ThatLightTermsPage = () => {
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

        <h1 className="mb-2 text-2xl font-bold text-foreground">{SERVICE_NAME} 이용약관</h1>
        <p className="mb-8 text-sm text-muted-foreground">시행일: {EFFECTIVE_DATE}</p>

        <div className="space-y-8 text-sm leading-relaxed text-foreground">
          <section>
            <h2 className="mb-2 text-base font-semibold">제1조 (목적)</h2>
            <p>
              이 약관은 {BUSINESS_INFO.companyName}(이하 "회사")가 제공하는 iOS·Android용 빈티지 카메라
              애플리케이션 "{SERVICE_NAME}"(이하 "앱")의 이용과 관련하여 회사와 이용자의 권리·의무를
              정합니다.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">제2조 (서비스)</h2>
            <p>
              앱은 기기 카메라로 사진·영상을 찍고 가상 카메라 효과를 적용해 기기에 저장하는 기능을
              제공합니다. 회원가입과 서버 저장은 없으며, 모든 사진·영상은 이용자의 기기에만 저장됩니다.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">제3조 (프리미엄 평생 이용권)</h2>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                평생 이용권은 한 번 결제하면 잠긴 가상 카메라를 계속 이용할 수 있는 비소모성 상품이며,
                자동 갱신 구독이 아닙니다.
              </li>
              <li>결제와 환불은 Apple App Store 또는 Google Play의 정책과 절차를 따릅니다.</li>
              <li>
                같은 스토어 계정이라면 앱의 "구매 복원" 기능으로 다른 기기나 재설치 후에도 이용권을 복원할
                수 있습니다.
              </li>
            </ol>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">제4조 (이용자의 콘텐츠)</h2>
            <p>
              이용자가 촬영한 사진·영상의 권리는 이용자에게 있으며, 회사는 이를 수집하지 않습니다. 이용자는
              촬영과 공유 시 관련 법령과 타인의 초상권·저작권 등 권리를 지켜야 합니다.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">제5조 (데이터 보관)</h2>
            <p>
              사진·영상은 기기 안에만 저장되므로, 앱 삭제나 기기 분실·고장 시 앱 안 갤러리의 파일은 복구할
              수 없습니다. 필요한 파일은 기기 사진 앱에 저장하거나 따로 백업하시기 바랍니다.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">제6조 (책임의 제한)</h2>
            <p>
              회사는 고의 또는 중대한 과실이 없는 한, 기기·운영체제 환경 차이로 인한 오작동이나 데이터
              손실에 대하여 책임을 지지 않습니다.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">제7조 (약관의 변경)</h2>
            <p>약관을 개정하는 경우 앱의 스토어 등록 정보 또는 본 페이지를 통해 고지합니다.</p>
          </section>

          <section className="border-t border-border pt-6">
            <p>이 약관은 {EFFECTIVE_DATE}부터 시행합니다.</p>
          </section>

          <section className="border-t border-border pt-6 text-muted-foreground">
            <p>상호: {BUSINESS_INFO.companyName}</p>
            <p>대표자: {BUSINESS_INFO.ceoName}</p>
            <p>사업자등록번호: {BUSINESS_INFO.businessNumber}</p>
            <p>통신판매업신고번호: {BUSINESS_INFO.mailOrderNumber}</p>
            <p>주소: {BUSINESS_INFO.address}</p>
            <p>이메일: {BUSINESS_INFO.email}</p>
            <p>고객센터: {BUSINESS_INFO.phone}</p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default ThatLightTermsPage;
