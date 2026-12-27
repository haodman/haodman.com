// 每条人物素材保留 5 秒。这里仅设置网页播到第几秒，允许小数。
// 进度、原声淡出、拖影和人物切换共用同一个停点。改完刷新即可。
(() => {
  const seconds = {
    D:  5,  // 蓝衣收手复位
    G:  5,  // 脚尖回转，视角回正
    AB: 5,  // 裙摆收拢，轻扶墨镜
    C:  4.4,  // 靴底踩拍，回到俯身位
    V:  3.5,  // 手回到镜框
    AD: 5,  // 落地，扶发接下一条
    AE: 5,  // 逆风回步，与 AD 起姿相同
    AF: 5,  // 跃步回身
    Y:  4.5,  // 鞋收回，双脚站稳
    Z:  5,  // 落地后绒球回弹
    X:  5,  // 碰拳后收手复位
    A:  4.5,  // 耳机回到耳边
    W:  4.5,  // 手掌收回，站稳后再切
    F:  5,  // 步态还原，卷发落下
    I:  5,  // 落地后抬头
    P:  5,  // 转身再回到俯身位
    AA: 4.4,  // 手袋抱稳，重心回正
  };
  if(typeof module!=='undefined' && module.exports)module.exports=seconds;
  if(typeof window!=='undefined' && window.Closet){
    for(const shot of window.Closet.shots){
      const limit=seconds[shot.key];
      if(Number.isFinite(limit)&&limit>0&&limit<=5)shot.duration=limit;
    }
  }
})();
