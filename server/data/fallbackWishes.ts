import type { AiTone, PrizeTier } from '../../shared/types/lixi'

export interface FallbackWishEntry {
  tier: PrizeTier
  aiTone: AiTone
  title: string
  wish: string
  prophecy: string
}

export const FALLBACK_WISHES: ReadonlyArray<FallbackWishEntry> = [
  // ======================== COMMON - LAY LOI (5) ========================
  {
    tier: 'common',
    aiTone: 'lay_loi',
    title: 'Chiến Thần Vượt Khó',
    wish: 'Tiền ít nhưng tình cảm nặng ký, cầm lấy lấy hên đầu năm cho đỡ trống ví nha!',
    prophecy: 'Đinh Mùi 2027 tuy khởi đầu khiêm tốn nhưng giữa năm tự nhiên có người trả nợ cũ.',
  },
  {
    tier: 'common',
    aiTone: 'lay_loi',
    title: 'Đại Gia Tương Lai',
    wish: 'Tờ này tuy nhỏ nhưng là hạt giống tỷ phú, nhớ giữ kỹ đừng tiêu vội trong hôm nay!',
    prophecy: 'Năm 2027 Đinh Mùi bạn sẽ chuyển từ hệ "cuối tháng ăn mì" sang "thích gì chốt nấy".',
  },
  {
    tier: 'common',
    aiTone: 'lay_loi',
    title: 'Hệ Tâm Linh Mạnh',
    wish: 'Nhân phẩm vừa đủ qua ải, cầm chút lộc đỏ để cả năm không bị sếp dí deadline!',
    prophecy: 'Đinh Mùi 2027 sao chiếu mệnh báo hiệu bạn sắp thoát kiếp làm không công.',
  },
  {
    tier: 'common',
    aiTone: 'lay_loi',
    title: 'Nhà Đầu Tư Khiêm Tốn',
    wish: 'Bốc được lộc khởi động nhẹ nhàng, coi như Chủ Xị tài trợ ly trà sữa full topping!',
    prophecy: 'Tới giữa năm 2027, mọi kèo rủ ăn nhậu của bạn đều có người khác giành trả tiền.',
  },
  {
    tier: 'common',
    aiTone: 'lay_loi',
    title: 'Vua Lì Đòn Nhân Phẩm',
    wish: 'Thần Tài bảo năm nay bạn giàu tình cảm trước, tiền bạc để quý II chuyển khoản bù!',
    prophecy: 'Năm 2027 Đinh Mùi, vận may bất ngờ sẽ gõ cửa đúng lúc tài khoản bạn còn 50k.',
  },

  // ======================== COMMON - LICH SU (5) ========================
  {
    tier: 'common',
    aiTone: 'lich_su',
    title: 'Lộc Nhỏ Đầu Xuân',
    wish: 'Gửi bạn chút lộc đỏ lấy may đầu năm, chúc một năm Đinh Mùi bình an và nhiều niềm vui.',
    prophecy: 'Năm 2027 sẽ mang đến nhiều cơ hội ổn định và những bước tiến vững chắc cho bạn.',
  },
  {
    tier: 'common',
    aiTone: 'lich_su',
    title: 'Khởi Đầu An Yên',
    wish: 'Món quà nhỏ chứa đựng lời chúc sức khỏe dồi dào, vạn sự hanh thông suốt bốn mùa.',
    prophecy: 'Đinh Mùi 2027 là năm bạn tích lũy bền bỉ để gặt hái thành quả lớn vào cuối năm.',
  },
  {
    tier: 'common',
    aiTone: 'lich_su',
    title: 'Mầm Lộc Khai Xuân',
    wish: 'Chúc bạn năm mới tâm an trí sáng, làm việc gì cũng thuận lợi và gặp nhiều quý nhân.',
    prophecy: 'Trong năm 2027, các dự định ấp ủ của bạn sẽ bắt đầu nảy mầm và sinh lời tốt đẹp.',
  },
  {
    tier: 'common',
    aiTone: 'lich_su',
    title: 'Tân Niên Cát Tường',
    wish: 'Trao tay phong bao đỏ thắm, chúc bạn và gia đình năm mới sung túc, sum vầy ấm áp.',
    prophecy: 'Đinh Mùi 2027 hứa hẹn nhiều tin vui trong công việc lẫn chuyện tình cảm gia đạo.',
  },
  {
    tier: 'common',
    aiTone: 'lich_su',
    title: 'Bình An Vạn Sự',
    wish: 'Chúc mừng năm mới! Mong bao lì xì này mở ra một năm 2027 nhẹ nhàng và nhiều tiếng cười.',
    prophecy: 'Năm 2027 tài vận của bạn tăng tiến đều đặn, ít sóng gió và nhiều phúc lộc.',
  },

  // ======================== RARE - LAY LOI (5) ========================
  {
    tier: 'rare',
    aiTone: 'lay_loi',
    title: 'Dân Chơi Hệ Đều Tay',
    wish: 'Nhân phẩm tầm trung cao cấp, đủ đi cà phê sang chảnh mà vẫn dư tiền đổ xăng cả tuần!',
    prophecy: 'Đinh Mùi 2027 báo hiệu lương thưởng tăng nhẹ nhưng tiền thưởng nóng lại nổ đều.',
  },
  {
    tier: 'rare',
    aiTone: 'lay_loi',
    title: 'Thánh Gặt Lộc Hạng Sang',
    wish: 'Lắc tay cực khét! Cầm số tiền này về mà tự hào vì đã vượt mặt phân nửa bàn tiệc!',
    prophecy: 'Năm 2027 Đinh Mùi bạn đi đâu cũng gặp kèo thơm, mua sale toàn trúng hàng xịn.',
  },
  {
    tier: 'rare',
    aiTone: 'lay_loi',
    title: 'Con Cưng Thần Tài',
    wish: 'Chủ Xị nhìn ví hơi nhói nhưng vẫn cười tươi trao lộc, chúc bạn cả năm tiền vô ào ào!',
    prophecy: 'Giữa năm 2027 bạn sẽ có một cú chốt đơn hoặc tăng thu nhập khiến bạn bè trầm trồ.',
  },
  {
    tier: 'rare',
    aiTone: 'lay_loi',
    title: 'Cao Thủ Săn Bao Đỏ',
    wish: 'Không quá ồn ào nhưng cứ lẳng lặng hốt lộc ngon, đúng chuẩn cao thủ ẩn danh!',
    prophecy: 'Đinh Mùi 2027, ví bạn lúc nào cũng dày hơn kỳ vọng và deadline tự động tránh xa.',
  },
  {
    tier: 'rare',
    aiTone: 'lay_loi',
    title: 'Ngôi Sao Sáng Ghế Nóng',
    wish: 'Tín hiệu vũ trụ xác nhận độ uy tín cực cao, nhận lộc này xong cả năm cứ thế phất!',
    prophecy: 'Năm 2027 Đinh Mùi, mọi kế hoạch du lịch và ăn ngon của bạn đều dư dả kinh phí.',
  },

  // ======================== RARE - LICH SU (5) ========================
  {
    tier: 'rare',
    aiTone: 'lich_su',
    title: 'Phúc Lộc Song Toàn',
    wish: 'Chúc bạn năm mới Đinh Mùi công thành danh toại, tài lộc hanh thông và luôn rạng rỡ.',
    prophecy: 'Năm 2027 mang đến bước ngoặt tích cực giúp thu nhập và uy tín của bạn tăng rõ rệt.',
  },
  {
    tier: 'rare',
    aiTone: 'lich_su',
    title: 'Tài Lộc Vượng Phát',
    wish: 'Phong bao may mắn gửi trao lời chúc phát tài phát lộc, mọi nỗ lực đều được đền đáp xứng đáng.',
    prophecy: 'Đinh Mùi 2027 là năm thuận buồm xuôi gió cho các kế hoạch tài chính và học hỏi.',
  },
  {
    tier: 'rare',
    aiTone: 'lich_su',
    title: 'Quý Nhân Phù Trợ',
    wish: 'Chúc bạn một năm mới rực rỡ thành công, gặp nhiều cộng sự tốt và gặt hái nhiều thắng lợi.',
    prophecy: 'Trong năm 2027, bạn sẽ đón nhận những cơ hội hợp tác giá trị ngoài mong đợi.',
  },
  {
    tier: 'rare',
    aiTone: 'lich_su',
    title: 'Xuân Sang Đắc Lộc',
    wish: 'Gửi tặng bạn phong bao đỏ thắm thay lời chúc năm mới dồi dào sức khỏe và thịnh vượng.',
    prophecy: 'Đinh Mùi 2027 hứa hẹn một năm cân bằng tuyệt vời giữa sự nghiệp thăng hoa và niềm vui.',
  },
  {
    tier: 'rare',
    aiTone: 'lich_su',
    title: 'Mã Đáo Thành Công',
    wish: 'Chúc bạn khai xuân rạng ngời, tiền tài rộng mở và gia đình luôn ngập tràn tiếng cười.',
    prophecy: 'Năm 2027 sẽ ghi dấu một cột mốc đáng nhớ trong công việc và cuộc sống của bạn.',
  },

  // ======================== LEGENDARY - LAY LOI (5) ========================
  {
    tier: 'legendary',
    aiTone: 'lay_loi',
    title: 'Trùm Cuối Ghế Nóng',
    wish: 'Nổ hũ kịch trần! Cầm tiền xong nhớ giữ bình tĩnh kẻo cả bàn đòi khao trà sữa ngay tại chỗ!',
    prophecy: 'Đinh Mùi 2027 đích thị là năm hoàng kim của bạn: tiền về như thác, tình duyên nở hoa.',
  },
  {
    tier: 'legendary',
    aiTone: 'lay_loi',
    title: 'Vua Nhân Phẩm 2027',
    wish: 'Thần Tài đích thân ký duyệt giải độc đắc! Hôm nay bạn chính thức là đại gia của cả phòng!',
    prophecy: 'Năm 2027 Đinh Mùi bạn đụng đâu trúng đó, cuối năm đếm tiền mỏi tay không hết.',
  },
  {
    tier: 'legendary',
    aiTone: 'lay_loi',
    title: 'Hủy Diệt Mọi Đối Thủ',
    wish: 'Lắc một cú bay luôn nóc nhà Chủ Xị! Xin nhận một lạy của toàn thể anh em bàn tiệc!',
    prophecy: 'Tiên tri 2027: tài khoản ngân hàng của bạn sắp đón nhiều pha ting-ting chấn động.',
  },
  {
    tier: 'legendary',
    aiTone: 'lay_loi',
    title: 'Sát Thủ Ví Chủ Xị',
    wish: 'Giải to nhất gọi tên bạn! Quả này Chủ Xị vừa khóc thầm vừa chuyển tiền ngay không kịp trở tay!',
    prophecy: 'Đinh Mùi 2027 vận đỏ rực trời, mọi KPI và mục tiêu lớn đều vượt xa mong đợi.',
  },
  {
    tier: 'legendary',
    aiTone: 'lay_loi',
    title: 'Thánh Hưởng Lộc Đỉnh Cao',
    wish: 'Nhân phẩm chạm ngưỡng vô cực! Đầu năm mà bốc cỡ này thì cả năm chỉ việc ngồi đếm lộc!',
    prophecy: 'Năm 2027 Đinh Mùi, bạn sẽ là người chốt được những thương vụ và cơ hội xịn nhất hội.',
  },

  // ======================== LEGENDARY - LICH SU (5) ========================
  {
    tier: 'legendary',
    aiTone: 'lich_su',
    title: 'Đại Cát Đại Lợi',
    wish: 'Xin chúc mừng lộc lớn đầu xuân! Chúc bạn năm Đinh Mùi đại thắng, phú quý vinh hoa viên mãn.',
    prophecy: 'Năm 2027 mở ra chu kỳ rực rỡ nhất với tài lộc bứt phá và thành tựu vượt bậc.',
  },
  {
    tier: 'legendary',
    aiTone: 'lich_su',
    title: 'Vinh Hoa Phú Quý',
    wish: 'Lộc vàng rực rỡ nhất đã thuộc về bạn! Kính chúc một năm mới bội thu thành công và hạnh phúc.',
    prophecy: 'Đinh Mùi 2027 là năm đại hỷ, mọi dự án lớn bạn dẫn dắt đều thu về kết quả vang dội.',
  },
  {
    tier: 'legendary',
    aiTone: 'lich_su',
    title: 'Thần Tài Gõ Cửa',
    wish: 'Khởi đầu năm mới với phong bao đặc biệt nhất, chúc bạn quanh năm sung túc và bình an.',
    prophecy: 'Trong năm 2027, tài vận hanh thông giúp bạn chạm tay vào những mục tiêu mơ ước.',
  },
  {
    tier: 'legendary',
    aiTone: 'lich_su',
    title: 'Kim Ngọc Mãn Đường',
    wish: 'Chúc mừng bạn đón lộc thượng hạng đầu năm! Nguyện chúc gia đạo an khang, sự nghiệp rạng danh.',
    prophecy: 'Đinh Mùi 2027 hội tụ thiên thời địa lợi, đưa bước đường công danh của bạn lên tầm cao mới.',
  },
  {
    tier: 'legendary',
    aiTone: 'lich_su',
    title: 'Thiên Thời Địa Lợi',
    wish: 'Phong bao đỉnh cao thay lời chúc năm 2027 đại phát tài, vạn điều tốt đẹp luôn song hành.',
    prophecy: 'Năm 2027 sẽ là dấu ấn huy hoàng với nhiều bước nhảy vọt về tài chính và niềm vui.',
  },
]

export function pickFallbackWish(
  tier: PrizeTier,
  aiTone: AiTone,
  rng: () => number = Math.random,
): { title: string; wish: string; prophecy: string } {
  const pool = FALLBACK_WISHES.filter((w) => w.tier === tier && w.aiTone === aiTone)
  const list = pool.length > 0 ? pool : FALLBACK_WISHES
  const idx = Math.min(Math.floor(Math.max(rng(), 0) * list.length), list.length - 1)
  const entry = list[idx]!
  return {
    title: entry.title,
    wish: entry.wish,
    prophecy: entry.prophecy,
  }
}
