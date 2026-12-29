# مراجعة واجهات PK المرئي

توضح المراجع أدناه صور Stitch المتاحة. الصور المقارنة الموجودة تعرض التنفيذ السابق وقت التقاطها. لم تُلتقط صور تشغيل جديدة في هذه الدفعة.

| الحالة | مرجع Stitch | التنفيذ |
| --- | --- | --- |
| الاستكشاف | ![مقارنة الاستكشاف](../app-stitch-rn/design-reference/review-wallet-explore-store-level/explore-comparison.png) | [بطاقات المواجهات](artifacts/streamzone/components/StreamZoneApp.tsx) |
| أدوات المضيف | ![مقارنة أدوات الغرفة](../app-stitch-rn/design-reference/review-next-four/room_tools-comparison.png) | زر PK داخل البث |
| المرشحون والدعوة | ![مرجع دعوات الغرف](../app-stitch-rn/design-reference/review-invites-profile-search-setup/room_invites-stitch.png) للاستئناس بأسلوب الدعوات | [قائمة المرشحين](artifacts/streamzone/components/PKInviteSheet.tsx) و[الدعوة الواردة](artifacts/streamzone/components/PKInviteDialog.tsx) |
| المواجهة والصدارة | ![مقارنة PK المرئي](../app-stitch-rn/design-reference/review-next-four/pk_battle-comparison.png) | [بطاقات المضيفين وشريط النقاط](artifacts/streamzone/components/PKBattleOverlay.tsx) |
| الهدايا | ![مقارنة صندوق الهدايا](../app-stitch-rn/design-reference/review-next-four/gift_tray-comparison.png) | اختيار المستلم من بطاقة المضيف داخل البث |
| الداعمون | مرجع PK المرئي أعلاه | فتح ملف الداعم من صورته ومعرّفه |
| النتيجة والسجل | [مرجع سجل PK الصوتي](../app-stitch-rn/artifacts/streamzone/components/preview/stitch-pk-history.tsx) للاستئناس بالتخطيط | [سجل PK المرئي](artifacts/streamzone/app/pk-history.tsx) |

## حالات مستحدثة

لا يتوفر مرجع مرئي مستقل لكل من تعذر عرض القناة الثانية على الجهاز، وإعادة المحاولة، ومهلة انقطاع المضيف المؤكدة من الخادم، وانتظار صرف المكافآت. تستخدم هذه الحالات ألوان الواجهة الحالية وأزرارها. تبقى واجهات PK الصوتي مستقلة.
