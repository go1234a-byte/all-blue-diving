/** 손님에게 보이는 강사 이름: 영어 이름·별명이 있으면 앞에 붙인다 (예: "ALEX 김진태"). */
export function instructorDisplayName(instructor: { name: string; nickname?: string }): string {
  return instructor.nickname ? `${instructor.nickname} ${instructor.name}` : instructor.name;
}
