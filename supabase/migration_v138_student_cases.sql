-- ============================================================================
-- migration_v138_student_cases.sql
-- v138 — Thêm 7 student case study, ở dạng ẨN (published = false).
-- Chạy SAU khi push_v138.bat đã xong và Vercel build xong, để hình hiện đủ.
-- Chạy trong: Supabase Dashboard > SQL Editor > New query.
-- An toàn khi chạy lại: bài đã có thì bỏ qua, không ghi đè phần bạn đã sửa.
-- Còn trống để điền trong trang Upload: Student(s), School, Year.
-- ============================================================================
do $mig$
declare
  v_author uuid;
begin
  select id into v_author from auth.users where lower(email) = 'thinh.dhl3105@gmail.com' limit 1;
  if v_author is null then
    raise exception 'Không tìm thấy tài khoản giảng viên, chưa thêm bài nào.';
  end if;

  -- 1. Maybelline New York
  insert into public.content (id, kind, title, summary, category, tags, brand, context, insight, creative_approach, execution, cover_url, images, author_id, published, created_at)
  values ('47fc7dc7-3387-53f9-8cb8-7441c2dc51d7', 'student', $kw$Say Hi to Shine — Maybelline × Em Xinh Say Hi 2027$kw$, $kw$Đề xuất tài trợ biến sân khấu Em Xinh Say Hi 2027 thành nơi chứng minh một thỏi son bóng vẫn có thể lì, thay vì chỉ xuất hiện như quảng cáo.$kw$, $kw$Media Selling$kw$, array[$kw$Media Selling$kw$, $kw$Sponsorship$kw$, $kw$Brand Integration$kw$]::text[], $kw$Maybelline New York$kw$,
    $kw$Maybelline New York có độ nhận biết cao tại Việt Nam nhưng đang quen thuộc mà thiếu mới mẻ, giữa một thị trường son cạnh tranh từ thương hiệu quốc tế, K-Beauty, C-Beauty đến local brand. Sản phẩm SuperStay Vinyl Ink có lớp nền bóng và giữ màu đến 16 giờ, trong khi nhiều người vẫn tin son bóng thì mau trôi, dễ lem.
Trong vai Media Owner VieChannel, nhóm đề xuất Maybelline tài trợ Em Xinh Say Hi 2027: 14 tập, phát thứ Bảy 20:00, rating mùa trước đạt 7.0 ở nhóm nữ 16–35 tuổi tại TP.HCM, rất gần với khách hàng mục tiêu của thương hiệu.$kw$,
    $kw$“Tôi thích hiệu ứng môi bóng và muốn thử phong cách mới, nhưng vẫn chọn son lì vì không muốn phải dặm lại liên tục.”
Rào cản của Vinyl Ink vì thế không chỉ nằm ở độ nhận biết, mà ở niềm tin vào hiệu năng: người dùng muốn có thêm lựa chọn mà không phải đánh đổi sự tiện lợi hằng ngày.$kw$,
    $kw$Big Idea: “Say Hi to Shine”, với key message “Say Hi Maybelline – Sao phải Shy, em mãi Xinh”.
Ý tưởng được nhân hóa thành hai nhân vật: Cô Bóng đại diện cho độ bóng (nổi bật, phóng khoáng, sáng tạo) và Cô Lì đại diện cho độ bền màu, không lem (bền bỉ, bản lĩnh, kiên định). Hai cô gặp nhau trên The Vinyl Stage với tinh thần “Bóng và Lì – Quẩy đi, ngại gì!”. Sân khấu trực tiếp trở thành màn demo sản phẩm: ít nói hơn, chứng minh nhiều hơn.$kw$,
    $kw$Ba giai đoạn: Ignite the Hype (tháng 5/2027), Dominate the Stage (31/05–23/08/2027) và Amplify the Legacy (cuối tháng 8 – tháng 9/2027).
• See it: tiết mục The Vinyl Stage, phòng trang điểm Vinyl Glam Room và The 16H Vinyl Challenge.
• Know it: series Get Ready With Em Xinh, thử thách Shake the Beat, Discover Your Vinyl.
• Try it: Vinyl Stage Booth cho khán giả trải nghiệm trực tiếp.
Nhóm đưa ra hai gói tài trợ: Say Hi to Shine 7,425 tỷ đồng (độc quyền ngành hàng) và Vinyl on Beat 4,64 tỷ đồng. Mục tiêu chính: rating 7.5, 3 triệu lượt xem digital và 5.000 lượt dùng thử.$kw$,
    $kw$/student-cases/maybelline/cover.jpg$kw$, array[$kw$/student-cases/maybelline/1-context.jpg$kw$, $kw$/student-cases/maybelline/2-insight.jpg$kw$, $kw$/student-cases/maybelline/3-creative.jpg$kw$, $kw$/student-cases/maybelline/4-execution.jpg$kw$, $kw$/student-cases/maybelline/5-roadmap.jpg$kw$, $kw$/student-cases/maybelline/6-roadmap.jpg$kw$, $kw$/student-cases/maybelline/7-roadmap.jpg$kw$]::text[],
    v_author, false, now() - interval '0 minutes')
  on conflict (id) do nothing;

  -- 2. CARE (dự án xã hội)
  insert into public.content (id, kind, title, summary, category, tags, brand, context, insight, creative_approach, execution, cover_url, images, author_id, published, created_at)
  values ('9429a669-d814-57dc-a440-d296a35e5a40', 'student', $kw$Tổ dân phố Cà Rê — Handle with CARE$kw$, $kw$Hai nhân vật Cà và Rê kể chuyện nuôi thú cưng bằng comic hài hước, để “thấy dễ thương muốn nuôi” trở thành một cam kết lâu dài.$kw$, $kw$Social Media Campaign$kw$, array[$kw$Social Media$kw$, $kw$Social Campaign$kw$, $kw$Storytelling$kw$]::text[], $kw$CARE (dự án xã hội)$kw$,
    $kw$Việt Nam có khoảng 28 triệu thú cưng, trong đó khoảng 11,8 triệu là chó mèo và tăng hơn 6,8% mỗi năm, còn các trạm cứu hộ vẫn liên tục tiếp nhận những bé bị bỏ rơi, bị thương hoặc bệnh.
Khảo sát 46 người của nhóm (chủ yếu là sinh viên TP.HCM) cho thấy 87% xem nuôi thú cưng là trách nhiệm lâu dài, nhưng 73,9% nhận định nhiều người chưa chuẩn bị kỹ trước khi nuôi. Dự án hướng đến người trẻ 18–24 tuổi tại TP.HCM, với hai mục tiêu: khuyến khích nhận nuôi thay vì mua và giảm hành vi bỏ rơi.$kw$,
    $kw$“Tôi từng nghĩ nhận nuôi là đưa một thú cưng ra khỏi nơi cứu hộ. Nhưng điều thú cưng cần không chỉ là được cứu hôm nay, mà là có người ở bên, bảo vệ và chăm sóc em có trách nhiệm.”
Người trẻ muốn có một bé nhưng lo mình không đủ khả năng: 73,9% sợ thú cưng bị bệnh, 45,7% thiếu thời gian. Khoảng cách cần giải quyết nằm giữa “muốn nuôi” và “sẵn sàng nuôi”.$kw$,
    $kw$Big Idea: “Care is a commitment”, đi theo hành trình Love → Care → Commitment.
Nhóm xây dựng một vũ trụ riêng mang tên “Tổ dân phố Cà Rê”. Tổ trưởng Cà là cảm xúc, yêu thương và luôn muốn giúp; “chị đại” Rê là lý trí, cân nhắc và trách nhiệm. Hai nhân vật thể hiện hai tiếng nói bên trong mỗi người khi quyết định nhận nuôi. Giọng điệu gần gũi, hài hước, không lên án và không khai thác hình ảnh đáng thương của thú cưng.$kw$,
    $kw$Chiến dịch chạy khoảng 6 tuần (24/09–05/11/2026) trên Instagram và Facebook, đi qua Awareness → Interest → Consideration → Action & Advocacy với 5 tactic:
• Comic “Chào xóm mới”, “Nộp CV” để thu hút chú ý.
• “Chuyện nhà Cà Rê” cung cấp kiến thức nuôi.
• CARE Check – “Buổi phỏng vấn làm Sen” giúp người xem tự đánh giá.
• “Hành trình về nhà” kể chuyện trước và sau khi nhận nuôi.
• “CARE cùng cộng đồng” mở ra các cách hỗ trợ khác.
Nội dung tách hai luồng: người đã sẵn sàng nhận nuôi và người chưa sẵn sàng nhưng vẫn muốn góp sức. Mục tiêu: khoảng 1.000 reach, 500–600 video views và 200–250 tương tác.$kw$,
    $kw$/student-cases/care/cover.jpg$kw$, array[$kw$/student-cases/care/1-context.jpg$kw$, $kw$/student-cases/care/2-insight.jpg$kw$, $kw$/student-cases/care/3-creative.jpg$kw$, $kw$/student-cases/care/4-execution.jpg$kw$, $kw$/student-cases/care/5-roadmap.jpg$kw$, $kw$/student-cases/care/6-roadmap.jpg$kw$, $kw$/student-cases/care/7-roadmap.jpg$kw$]::text[],
    v_author, false, now() - interval '1 minutes')
  on conflict (id) do nothing;

  -- 3. Viettel Money
  insert into public.content (id, kind, title, summary, category, tags, brand, context, insight, creative_approach, execution, cover_url, images, author_id, published, created_at)
  values ('c5e4c29a-ac27-553f-b950-85b1c909de74', 'student', $kw$Một đồng tiết kiệm, tỷ đồng ước mơ$kw$, $kw$Kế hoạch direct marketing đưa thói quen tiết kiệm đến sinh viên bằng một trò chơi bắn thiên thạch ngay trong ứng dụng.$kw$, $kw$Digital Campaign$kw$, array[$kw$Digital$kw$, $kw$Direct Marketing$kw$, $kw$Gamification$kw$]::text[], $kw$Viettel Money$kw$,
    $kw$Viettel Money ra mắt tháng 12/2021 và theo số liệu nhóm tổng hợp đã có 25 triệu người dùng, so với 31 triệu của MoMo. Lợi thế khác biệt là lãi suất tiết kiệm 6,6%, cao hơn MoMo (5%) và ZaloPay (5,2%), cùng ưu đãi cho khách hàng dùng sim Viettel.
Nhóm chọn sinh viên 18–22 tuổi tại các thành phố lớn, gồm cả người còn phụ thuộc gia đình lẫn người đã đi làm thêm. Mục tiêu là tạo xu hướng tiết kiệm trong giới trẻ và thu hút người dùng Gen Z mới.$kw$,
    $kw$Người trẻ thích bắt kịp xu hướng, đồng thời khao khát độc lập tài chính, không muốn phụ thuộc vào gia đình hay công việc.
Mong muốn thì có, kỹ năng thì còn thiếu: theo khảo sát của MasterCard, người trẻ Việt đạt 73 điểm về hiểu biết tài chính chung nhưng chỉ 52 điểm về quản lý tiền cơ bản và 51 điểm về đầu tư.$kw$,
    $kw$Big Idea: “Tạo dựng xu hướng, xây dựng tương lai từ mỗi đồng ví”, với key message “Một đồng tiết kiệm – Tỷ đồng ước mơ”.
Lời hứa được chứng minh bằng một bảng tính cụ thể: bắt đầu để dành từ năm 18 tuổi và tăng dần theo thu nhập, đến năm 29 tuổi số tiền cả gốc lẫn lãi có thể vượt 1,1 tỷ đồng. Tiết kiệm không còn là lời khuyên khô khan mà trở thành một đích đến nhìn thấy được.$kw$,
    $kw$Ba giai đoạn từ 21/8 đến 31/10:
• Trigger: quảng cáo khung và poster tại 30 trường đại học ở TP.HCM và Hà Nội, cùng game “Bắn Thiên Thạch”. Người chơi tải app để nhận một lượt mỗi ngày và nạp 30.000 đồng vào tiết kiệm để có thêm lượt. Hỗ trợ bằng 35 bài PR, fanpage và quảng cáo TikTok, Facebook.
• Engage: hợp tác 20 lượt TikToker/KOL.
• Giai đoạn cuối: lễ trao giải cho 30 người thắng và truyền thông sau sự kiện.
Mục tiêu: hơn 1 triệu sinh viên biết đến chiến dịch và 63.855 lượt tải app.$kw$,
    $kw$/student-cases/viettel/cover.jpg$kw$, array[$kw$/student-cases/viettel/1-context.jpg$kw$, $kw$/student-cases/viettel/2-insight.jpg$kw$, $kw$/student-cases/viettel/3-creative.jpg$kw$, $kw$/student-cases/viettel/4-execution.jpg$kw$, $kw$/student-cases/viettel/5-roadmap.jpg$kw$, $kw$/student-cases/viettel/6-roadmap.jpg$kw$, $kw$/student-cases/viettel/7-roadmap.jpg$kw$]::text[],
    v_author, false, now() - interval '2 minutes')
  on conflict (id) do nothing;

  -- 4. AFC (Kinh Đô)
  insert into public.content (id, kind, title, summary, category, tags, brand, context, insight, creative_approach, execution, cover_url, images, author_id, published, created_at)
  values ('42ebf2ff-df09-5f57-ac03-896e21cdf1ac', 'student', $kw$Summer Taste, Summer Babes! — AFC$kw$, $kw$AFC mượn tiếng “crack” của bánh để đập tan những lời phán xét ngoại hình và trả lại cho người trẻ một mùa hè ăn uống thoải mái.$kw$, $kw$IMC Campaign$kw$, array[$kw$IMC$kw$, $kw$Creative$kw$, $kw$Branding$kw$]::text[], $kw$AFC (Kinh Đô)$kw$,
    $kw$AFC là dòng bánh cracker dinh dưỡng của Kinh Đô, ra đời năm 1999, bổ sung canxi, vitamin D, vitamin E và chất xơ, có nhiều vị từ lúa mì, rau, rong biển đến bò bít tết. Trên kệ hàng, AFC cạnh tranh với Ritz, Gouté và Gery.
Đối tượng là người trẻ 18–35 tuổi, sinh viên và nhân viên văn phòng ở đô thị. Họ muốn món ăn vặt lành mạnh, thích chụp ảnh, mua sắm online và quan tâm đến khuyến mãi.$kw$,
    $kw$Nỗi sợ bị phán xét khi tăng cân hay thay đổi vóc dáng khiến nhiều người trẻ tự giới hạn lựa chọn món ăn và ăn uống không thoải mái.
Họ muốn món ăn phù hợp với lối sống lành mạnh, nhưng điều đè nặng lại là lời nói của người khác: “fat”, “eat less”, “lose some weight”.$kw$,
    $kw$Big Idea: “Summer Taste, Summer Babes!”. Mùa hè là để đi chơi và thưởng thức món ngon, đừng để những lời phán xét độc hại làm hỏng nó.
Key message chơi chữ từ tiếng bánh giòn: “CRACK AFC – CRACK LỜI ĐÁNH GIÁ!”, cùng tagline “AFC – Ăn Fải Cuốn!”. TVC kể về Hạ, cô gái đứng trước tấm gương dán đầy lời chê bai. Cô đập vỡ gương và bước vào AFC Summer World, nơi cô cùng bạn bè tận hưởng mùa hè theo cách của mình.$kw$,
    $kw$Bốn tháng hè, ba giai đoạn:
• Trigger (01/05–15/06): TVC trên YouTube, OOH, PR và cuộc thi ảnh “Ăn Cực Đã, Pose Thả Ga!”.
• Launching (16/06–31/07): minigame “Summer Babes, Summer Taste”, thử thách nấu ăn “Tasty Summer Ever!” và hợp tác với Shopee, Lazada.
• Closing (01/08–31/08): minigame “Finish the Dish” và khuyến mãi mua 3 tặng 1.
KOL/KOC, TikTok, Facebook và Instagram chạy xuyên suốt, kèm bộ AFC Summer Stickers. Tổng ngân sách 7,15 tỷ đồng.$kw$,
    $kw$/student-cases/afc/cover.jpg$kw$, array[$kw$/student-cases/afc/1-context.jpg$kw$, $kw$/student-cases/afc/2-insight.jpg$kw$, $kw$/student-cases/afc/3-creative.jpg$kw$, $kw$/student-cases/afc/4-execution.jpg$kw$, $kw$/student-cases/afc/5-roadmap.jpg$kw$, $kw$/student-cases/afc/6-roadmap.jpg$kw$]::text[],
    v_author, false, now() - interval '3 minutes')
  on conflict (id) do nothing;

  -- 5. LIFE 101 (dự án sinh viên)
  insert into public.content (id, kind, title, summary, category, tags, brand, context, insight, creative_approach, execution, cover_url, images, author_id, published, created_at)
  values ('7c1e439f-215f-5b48-a350-3a69d2ff6c42', 'student', $kw$LIFE 101 — Tự học trước, khỏi “ước gì”$kw$, $kw$Nếu cuộc sống không có giáo trình thì tự viết một cuốn: dự án thật trên Facebook và TikTok, dạy Gen Z những kỹ năng trường học chưa dạy.$kw$, $kw$Social Media Campaign$kw$, array[$kw$Social Media$kw$, $kw$Content Strategy$kw$, $kw$Gen Z$kw$]::text[], $kw$LIFE 101 (dự án sinh viên)$kw$,
    $kw$Gen Z bước vào tuổi trưởng thành với hàng loạt “điểm mù”: lương gross và net, thuế, hợp đồng thuê nhà, ranh giới công sở. Trong khảo sát 113 người của nhóm, 67,6% rất thường xuyên rơi vào cảnh “tới lúc gặp rắc rối mới phát hiện ra mình chưa hề được dạy về nó”.
Khi cần giúp, 49,6% hỏi bạn bè cũng thiếu kinh nghiệm như mình, còn 43,4% tra Google/AI thì thấy thông tin hỗn loạn, khó áp dụng. Dự án nhắm đến người 18–22 tuổi: sinh viên, thực tập sinh và người mới tốt nghiệp.$kw$,
    $kw$“Mình khao khát được tự lo cho cuộc đời mình, nhưng thực tế lại liên tục xuất hiện những bài kiểm tra không báo trước. Mình cần một ‘giáo trình’ thực tế, dễ áp dụng để có thể trang bị trước, thay vì phải liên tục trả giá để rút kinh nghiệm.”$kw$,
    $kw$Big Idea: “If life has no syllabus, let’s create one.” Tagline: “Tự học trước, khỏi ‘ước gì’”.
LIFE 101 đóng vai The (funny) Mentor: gần gũi, hài hước, không phán xét. Nội dung được đánh số như một môn học (Lesson 01, 02…) và theo công thức Hook → Learn → Remember: mở bằng một nỗi đau thật trong 3 giây, chia nhỏ kiến thức thành một mẹo và một hành động, rồi khép lại bằng câu “You didn’t know? That’s okay. That’s why we have LIFE 101.”$kw$,
    $kw$Dự án chạy thật từ 09/10 đến 04/11/2026 với hai chủ đề Survival 101 (thuê trọ, tiền cọc, điện nước) và Paycheck 101 (lương, trợ cấp thực tập).
• Facebook là nơi lưu trữ kiến thức: checklist, infographic, quiz, mẫu hợp đồng. Kết quả: 18 bài, 184 followers, 727 tương tác, đạt 151% KPI tương tác.
• TikTok lo phần khám phá: skit, trend, video ngắn. Kết quả: 12 video, 8.884 lượt xem, 752 tương tác, nhưng chỉ đạt 127/200 followers mục tiêu.
Bài học nhóm rút ra: nội dung hài hước, dễ đồng cảm kéo tương tác tốt hơn, còn video kiến thức cần hook mạnh và ngắn gọn hơn để giữ người xem.$kw$,
    $kw$/student-cases/life101/cover.jpg$kw$, array[$kw$/student-cases/life101/1-context.jpg$kw$, $kw$/student-cases/life101/2-insight.jpg$kw$, $kw$/student-cases/life101/3-creative.jpg$kw$, $kw$/student-cases/life101/4-execution.jpg$kw$, $kw$/student-cases/life101/5-roadmap.jpg$kw$, $kw$/student-cases/life101/6-roadmap.jpg$kw$, $kw$/student-cases/life101/7-roadmap.jpg$kw$, $kw$/student-cases/life101/8-roadmap.jpg$kw$]::text[],
    v_author, false, now() - interval '4 minutes')
  on conflict (id) do nothing;

  -- 6. UNIQLO
  insert into public.content (id, kind, title, summary, category, tags, brand, context, insight, creative_approach, execution, cover_url, images, author_id, published, created_at)
  values ('5be53348-72a4-5f47-a2ab-1df006fb5477', 'student', $kw$Grace in the Sun — UNIQLO AIRism$kw$, $kw$Trời càng nóng, giảm giá càng cao: chiến dịch biến cái nắng Sài Gòn thành lý do để thử áo chống nắng AIRism.$kw$, $kw$Digital Campaign$kw$, array[$kw$Digital$kw$, $kw$Direct Marketing$kw$, $kw$Creative$kw$]::text[], $kw$UNIQLO$kw$,
    $kw$UNIQLO vào Việt Nam từ tháng 12/2019 và có 22 cửa hàng tính đến tháng 12/2023. Thị trường còn phân mảnh: UNIQLO chỉ chiếm 1,3%, nhưng nhóm thời trang có thương hiệu đang tăng trưởng 24% mỗi năm.
Khảo sát 68 người của nhóm cho thấy 95,5% dùng kem chống nắng và 86,4% mặc áo khoác dày, trong khi chỉ 25,8% dùng áo làm từ vải chống tia UV. Đối tượng là nữ nhân viên văn phòng 25–30 tuổi ở các thành phố lớn, thường xuyên di chuyển.$kw$,
    $kw$Phụ nữ có nhịp sống năng động cần trang phục vừa giúp họ di chuyển, vừa bảo vệ họ. Áo chống nắng truyền thống lại cồng kềnh, màu sắc chói và chất vải nặng, không hợp với phong cách tối giản họ theo đuổi.
Họ tìm một chiếc áo nhẹ, dễ mang theo, hợp cả khi đi làm lẫn đi chơi mà không phải hy sinh gu thời trang.$kw$,
    $kw$Big Idea: “Grace in the Sun”. Key message: “Be Active. Be Protective.”
Nội dung xoay quanh ba góc: chống nắng với cảm giác mát lạnh; nhẹ và gấp gọn; khô thoáng, khử mùi cả ngày. Mỗi tính năng được chuyển thành một trải nghiệm nhìn thấy được, như video CGI chiếc áo khổng lồ bay ngang phố, che nắng và thổi gió mát cho người đi bộ.$kw$,
    $kw$12 tuần, từ 10/2 đến 4/5/2025:
• Awareness: thử thách ngoài trời “Conquer the Sun with UNIQLO” có livestream, video CGI và quảng cáo 6 giây “Áo thần kỳ nè UNIQLO!”.
• Consideration: trạm dừng chân “Oasis of AIRism” ở phố đi bộ Nguyễn Huệ, game gấp áo “AIRism Fold Battle” và tài trợ giải chạy.
• Purchase: màn hình DOOH cho thử áo ảo, tính năng Heat-Activated Discount giảm giá theo nhiệt độ (38°C = 38%) và hoạt động tại cửa hàng.
Mục tiêu: 1,26 triệu lead, 472.000 áo bán ra và 175.000 lượt cài app.$kw$,
    $kw$/student-cases/uniqlo/cover.jpg$kw$, array[$kw$/student-cases/uniqlo/1-context.jpg$kw$, $kw$/student-cases/uniqlo/2-insight.jpg$kw$, $kw$/student-cases/uniqlo/3-creative.jpg$kw$, $kw$/student-cases/uniqlo/4-execution.jpg$kw$, $kw$/student-cases/uniqlo/5-roadmap.jpg$kw$, $kw$/student-cases/uniqlo/6-roadmap.jpg$kw$, $kw$/student-cases/uniqlo/7-roadmap.jpg$kw$]::text[],
    v_author, false, now() - interval '5 minutes')
  on conflict (id) do nothing;

  -- 7. PetChoy
  insert into public.content (id, kind, title, summary, category, tags, brand, context, insight, creative_approach, execution, cover_url, images, author_id, published, created_at)
  values ('0d65e5f2-23dc-57b4-8344-83fca6e38dd7', 'student', $kw$Boss khoẻ mê, sen đỡ ghê — PetChoy$kw$, $kw$PetChoy mang Tết đến cho các “Boss” bằng một phiên chợ Tết ảo và lời hứa bữa ăn chuẩn dinh dưỡng, để “sen” bớt lo.$kw$, $kw$Digital Campaign$kw$, array[$kw$Digital$kw$, $kw$Direct Marketing$kw$, $kw$Tết$kw$]::text[], $kw$PetChoy$kw$,
    $kw$PetChoy ra đời đầu năm 2020 tại Thủ Đức, TP.HCM, đi vào thị trường ngách thức ăn tươi cho chó mèo với tiêu chí dinh dưỡng, an toàn và giá phù hợp. Thị trường thức ăn thú cưng Việt Nam dự kiến tăng 6,1% mỗi năm giai đoạn 2023–2028, nhưng phần lớn thị phần thuộc về thương hiệu nước ngoài.
Đối tượng chính là Gen Y 26–35 tuổi tại TP.HCM, thu nhập từ 10–25 triệu đồng trở lên, xem thú cưng như thành viên trong gia đình.$kw$,
    $kw$Một trong những bài toán khó nhất của người nuôi thú cưng là bữa ăn của “Boss”.
Thức ăn ngoại thì đắt, đồ ăn thừa thì không tốt, còn tự nấu lại khó đủ chất: bữa ăn cân bằng cần 42–48 dưỡng chất, trong khi 95% công thức tự nấu thiếu ít nhất một chất thiết yếu. “Sen” muốn điều tốt nhất cho thú cưng nhưng cần một lựa chọn vừa chuẩn dinh dưỡng, vừa đỡ vất vả.$kw$,
    $kw$Big Idea: “Celebrate Tet with the Best Choice for Your Pet”. Key message: “Boss khoẻ mê, sen đỡ ghê”.
Tết là dịp sum họp, và thú cưng cũng là người nhà. Concept “PetChoy Tet Fiesta Experience” tạo ra một cái Tết cho cả Boss lẫn sen, nói bằng ngôn ngữ vui nhộn quen thuộc của cộng đồng nuôi thú cưng.$kw$,
    $kw$Ba tháng trước Tết, từ 1/11/2023 đến 31/1/2024:
• Trigger: lịch đếm ngược Tết, nội dung trong các nhóm thú cưng trên Facebook và thử thách TikTok về dinh dưỡng.
• Engage: chợ Tết ảo trên website để người dùng dạo gian hàng và mua sản phẩm, thử thách ảnh thú cưng đón Tết và livestream kể chuyện.
• Amplify: voucher, quà tặng và chương trình khách hàng thân thiết “Bé Sen Tích điểm”.
Ngân sách 330 triệu đồng, mục tiêu khoảng 1.000 đơn hàng.$kw$,
    $kw$/student-cases/petchoy/cover.jpg$kw$, array[$kw$/student-cases/petchoy/1-context.jpg$kw$, $kw$/student-cases/petchoy/2-insight.jpg$kw$, $kw$/student-cases/petchoy/3-creative.jpg$kw$, $kw$/student-cases/petchoy/4-execution.jpg$kw$, $kw$/student-cases/petchoy/5-roadmap.jpg$kw$, $kw$/student-cases/petchoy/6-roadmap.jpg$kw$, $kw$/student-cases/petchoy/7-roadmap.jpg$kw$]::text[],
    v_author, false, now() - interval '6 minutes')
  on conflict (id) do nothing;
end $mig$;

-- Kiểm tra: phải ra 7 dòng, cột published = false
select title, category, array_length(images, 1) as so_hinh, published
from public.content
where id in ('47fc7dc7-3387-53f9-8cb8-7441c2dc51d7', '9429a669-d814-57dc-a440-d296a35e5a40', 'c5e4c29a-ac27-553f-b950-85b1c909de74', '42ebf2ff-df09-5f57-ac03-896e21cdf1ac', '7c1e439f-215f-5b48-a350-3a69d2ff6c42', '5be53348-72a4-5f47-a2ab-1df006fb5477', '0d65e5f2-23dc-57b4-8344-83fca6e38dd7')
order by created_at desc;
