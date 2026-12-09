/** 손님에게 보이는 강사 이름: 닉네임이 있으면 앞에 붙인다 (예: "ALEX 김진태"). */
export function instructorDisplayName(instructor: { name: string; nickname?: string }): string {
  return instructor.nickname ? `${instructor.nickname} ${instructor.name}` : instructor.name;
}
