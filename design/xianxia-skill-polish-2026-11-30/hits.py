from PIL import Image
import sys
D='/Users/zhangnu/WeChatProjects/rainy-mushroom/design/xianxia-skill-polish-2026-11-30/'+(sys.argv[1] if len(sys.argv)>1 else 'reel')+'/'
rows=[('sj_moon',[3,4,5,6]),('sj_cross',[3,4,5,8]),('sj_line',[12,16,20,24]),('evo_tiandi',[14,16,18,20]),('sj_formation',[30,36,42,48])]
W,H=400,300;c=Image.new('RGB',(W*4,H*len(rows)))
for r,(k,fs) in enumerate(rows):
    for i,f in enumerate(fs):
        t=+(f/30)
        try:c.paste(Image.open(D+f'{k}-{("%g" % round(t,4))}.png').convert('RGB').crop((440,160,1040,610)).resize((W,H)),(i*W,r*H))
        except Exception as e:print(e)
c.save(D+'hits.png')
