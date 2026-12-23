// Kịch bản chương 1 "Bàn Học Của Bông".
// Mỗi kịch bản là danh sách khung (panel): bối cảnh, dàn nhân vật, các câu thoại.
(function () {
  'use strict';
  const SCD = window.SCD;
  const C = SCD.C;

  SCD.SPEAKERS = {
    minh: { name: 'Minh', color: C.navy },
    thu: { name: 'Thư', color: C.roseDark },
    ongto: { name: 'Ông Tơ', color: '#7a3b3f' },
    bong: { name: 'Bông', color: '#6f7f62' },
  };

  const S = (SCD.story = {});

  S.prologue = [
    {
      bg: 'apartment',
      cast: [],
      lines: [
        { text: 'Hải Phòng, một đêm cuối thu.' },
        { who: 'thu', text: 'Anh lúc nào cũng bận. Bận đến mức quên cả sinh nhật con.' },
        { who: 'minh', text: 'Còn em thì lúc nào cũng chỉ nhìn thấy những gì anh làm sai.' },
        { who: 'thu', text: '...Có lẽ mình nên dừng lại thôi anh ạ.' },
        { text: 'Sau cánh cửa khép hờ, có một người nhỏ xíu đã nghe thấy tất cả.' },
      ],
    },
    {
      bg: 'bongroom',
      cast: [{ who: 'bong', x: 0.3, s: 3.2, y: 0.76, f: 1, expr: 'sad' }],
      lines: [
        { who: 'bong', expr: 'sad', text: 'Bố là chú búp bê áo xanh. Mẹ là cô búp bê váy hồng.' },
        { who: 'bong', expr: 'normal', text: 'Bà ngoại kể, Ông Tơ buộc chỉ đỏ thì người ta không bao giờ lạc nhau.' },
        { who: 'bong', expr: 'cry', text: 'Con buộc thật chặt nhé... Ông Tơ ơi, đừng để bố mẹ con xa nhau.' },
        { text: 'Một giọt nước mắt rơi xuống sợi chỉ. Ánh trăng ngoài cửa sổ chợt sáng bừng.' },
      ],
    },
    {
      bg: 'moon',
      cast: [{ who: 'ongto', x: 0.5, s: 3.2, y: 0.7, f: 1, float: true }],
      lines: [
        { who: 'ongto', text: 'Hô hô! Lâu lắm rồi mới có người gọi đúng tên ta!' },
        { who: 'ongto', text: 'Chỉ đỏ đã buộc, lời ước đã thành. Để xem hai đứa lớn đầu kia gỡ rối thế nào!' },
      ],
    },
    {
      bg: 'desk',
      cast: [
        { who: 'minh', x: 0.36, s: 2.6, y: 0.74, f: 1, expr: 'surprised' },
        { who: 'thu', x: 0.62, s: 2.6, y: 0.74, f: -1, expr: 'surprised' },
        { who: 'ongto', x: 0.84, s: 1.7, y: 0.36, f: -1, float: true },
      ],
      thread: [0, 1],
      lines: [
        { who: 'minh', expr: 'surprised', text: 'Cái... cái gì thế này? Sao anh lại bằng giấy?!' },
        { who: 'thu', expr: 'worried', text: 'Tay em... bị buộc vào tay anh?' },
        { who: 'ongto', text: 'Chào hai búp bê! Ta là Ông Tơ. Chuyên se duyên, nghìn năm kinh nghiệm, chưa đứt mối nào!' },
        {
          who: 'ongto',
          text: 'Muốn làm người trở lại thì đi hết cuốn truyện này, cùng nhau. Sợi chỉ không cắt được đâu, kể cả bằng kéo nhé anh Minh.',
        },
        { who: 'minh', expr: 'angry', text: '...Sao ông biết tôi định thử?' },
        { who: 'ongto', text: 'Ta biết hết. Nào, lên đường!' },
      ],
    },
  ];

  S.ch1intro = [
    {
      bg: 'card',
      card: ['Chương 1', 'Bàn Học Của Bông'],
      cast: [],
      lines: [{ text: '' }],
    },
    {
      bg: 'desk',
      cast: [
        { who: 'minh', x: 0.36, s: 2.6, y: 0.74, f: 1, expr: 'normal' },
        { who: 'thu', x: 0.62, s: 2.6, y: 0.74, f: -1, expr: 'normal' },
        { who: 'ongto', x: 0.84, s: 1.7, y: 0.36, f: -1, float: true },
      ],
      thread: [0, 1],
      lines: [
        { who: 'ongto', text: 'Anh Minh, cầm lấy cây kéo này. Nó cắt được mọi thứ bằng giấy, trừ sợi chỉ.' },
        { who: 'ongto', text: 'Còn Thư, sợi chỉ sẽ nghe lời con. Bấm nút kéo chỉ, anh ấy bay về phía con ngay.' },
        { who: 'thu', expr: 'smile', text: 'Kéo anh ấy về à? Cái này em làm mười năm nay rồi.' },
        { who: 'minh', expr: 'angry', text: '...' },
        { who: 'ongto', text: 'Đích đến là con hạc giấy cuối bàn. Hai người phải cùng chạm vào nó!' },
      ],
    },
  ];

  S.inter1 = [
    {
      bg: 'desk',
      cast: [
        { who: 'minh', x: 0.38, s: 2.6, y: 0.74, f: 1, expr: 'normal' },
        { who: 'thu', x: 0.6, s: 2.6, y: 0.74, f: -1, expr: 'normal' },
        { who: 'ongto', x: 0.84, s: 1.7, y: 0.36, f: -1, float: true },
      ],
      thread: [0, 1],
      crane: true,
      lines: [
        { who: 'thu', expr: 'normal', text: 'Anh nặng thật đấy.' },
        { who: 'minh', expr: 'worried', text: 'Lúc nãy... cảm ơn em đã kéo anh lên.' },
        { who: 'thu', expr: 'sad', text: 'Em quen rồi. Mười năm nay vẫn thế mà.' },
        { who: 'ongto', text: 'Ồ hô, có tiến bộ! Tiếp theo là vượt biển mực. Một con thuyền, hai mái chèo.' },
        { who: 'ongto', text: 'Mỗi người một mái. Cùng chèo thì thuyền đi thẳng, chèo lệch là xoay vòng vòng đấy!' },
      ],
    },
  ];

  S.inter2 = [
    {
      bg: 'desk',
      cast: [
        { who: 'minh', x: 0.38, s: 2.6, y: 0.74, f: 1, expr: 'smile' },
        { who: 'thu', x: 0.6, s: 2.6, y: 0.74, f: -1, expr: 'normal' },
      ],
      thread: [0, 1],
      lines: [
        { who: 'minh', expr: 'smile', text: 'Hồi mới cưới mình đi thuyền ở Cát Bà, em nhớ không?' },
        { who: 'thu', expr: 'smile', text: 'Nhớ chứ. Anh chèo lệch suốt, hai đứa xoay vòng giữa vịnh.' },
        { who: 'minh', expr: 'happy', text: 'Thế mà em cười cả buổi.' },
        { who: 'thu', expr: 'sad', text: '...Lâu lắm rồi em không cười như thế.' },
      ],
    },
    {
      bg: 'eraser',
      cast: [
        { who: 'minh', x: 0.38, s: 2.6, y: 0.74, f: 1, expr: 'surprised' },
        { who: 'thu', x: 0.6, s: 2.6, y: 0.74, f: -1, expr: 'surprised' },
        { who: 'ongto', x: 0.86, s: 1.7, y: 0.36, f: -1, float: true },
      ],
      thread: [0, 1],
      lines: [
        { text: 'RẦM! Một cái bóng hồng khổng lồ phủ xuống mặt bàn.' },
        {
          who: 'ongto',
          text: 'Ối dồi ôi, Cục Tẩy! Nó xoá sạch những gì người ta bỏ quên, xoá cả bức tranh gia đình Bông vẽ đấy!',
        },
        { who: 'ongto', text: 'Khi nó cắm xuống giấy, hai đứa đứng hai bên rồi cùng bấm nút kỹ năng để siết chỉ!' },
        { who: 'ongto', text: 'Một sợi chỉ thì yếu. Hai đầu cùng kéo mới chặt!' },
      ],
    },
  ];

  S.inter3 = [
    {
      bg: 'drawing',
      cast: [],
      lines: [
        { who: 'thu', expr: 'sad', text: 'Bức tranh này... Bông vẽ hồi mẫu giáo. Ba người nắm tay nhau.' },
        { who: 'minh', expr: 'sad', text: 'Anh dán nó trên bàn làm việc. Mấy năm rồi anh không nhìn tới.' },
      ],
    },
    {
      bg: 'desk',
      cast: [
        { who: 'minh', x: 0.38, s: 2.6, y: 0.74, f: 1, expr: 'normal' },
        { who: 'thu', x: 0.6, s: 2.6, y: 0.74, f: -1, expr: 'normal' },
        { who: 'ongto', x: 0.84, s: 1.7, y: 0.36, f: -1, float: true },
      ],
      thread: [0, 1],
      lines: [
        { who: 'ongto', text: 'Nghỉ tay chút nào! Ta có trò này: kéo co bằng chỉ đỏ.' },
        { who: 'ongto', text: 'Thắng thua không quan trọng... nhưng ai thua thì phải xin lỗi trước!' },
        { who: 'minh', expr: 'angry', text: 'Chơi!' },
        { who: 'thu', expr: 'angry', text: 'Chơi thì chơi!' },
      ],
    },
  ];

  // Kết chương: lời thoại đổi theo người thua trò kéo co (0 = Minh, 1 = Thư)
  S.ending = function (loser) {
    const minhLost = loser !== 1;
    return [
      {
        bg: 'desk',
        cast: [
          { who: 'minh', x: 0.4, s: 2.6, y: 0.74, f: 1, expr: minhLost ? 'sad' : 'normal' },
          { who: 'thu', x: 0.58, s: 2.6, y: 0.74, f: -1, expr: minhLost ? 'normal' : 'sad' },
        ],
        thread: [0, 1],
        lines: minhLost
          ? [
              {
                who: 'minh',
                expr: 'sad',
                text: 'Được rồi, anh nhận thua. Và... anh xin lỗi. Vì quên sinh nhật con, vì về muộn, vì tất cả.',
              },
              { who: 'thu', expr: 'sad', text: 'Em cũng xin lỗi. Vì chỉ nhìn thấy những gì anh làm sai.' },
            ]
          : [
              { who: 'thu', expr: 'sad', text: 'Em thua. Em xin lỗi... vì lúc nào cũng chỉ nhìn thấy những gì anh làm sai.' },
              { who: 'minh', expr: 'sad', text: 'Anh cũng xin lỗi. Vì quên sinh nhật con, vì về muộn, vì tất cả.' },
            ],
      },
      {
        bg: 'end',
        cast: [
          { who: 'minh', x: 0.44, s: 2.6, y: 0.74, f: 1, expr: 'smile' },
          { who: 'thu', x: 0.56, s: 2.6, y: 0.74, f: -1, expr: 'smile' },
          { who: 'ongto', x: 0.84, s: 1.7, y: 0.36, f: -1, float: true },
        ],
        thread: [0, 1],
        glow: true,
        lines: [
          { who: 'ongto', text: 'Một sợi chỉ thì dễ đứt. Nhưng hai sợi xoắn vào nhau, kéo mãi cũng không đứt.' },
          { who: 'ongto', text: 'Nhưng đừng mừng vội! Ngoài ban công trời đang mưa to lắm...' },
        ],
      },
      {
        bg: 'card',
        card: ['Hết chương 1', 'Còn tiếp: Chương 2 · Ban Công Mưa'],
        cast: [],
        lines: [{ text: '' }],
      },
    ];
  };
})();
