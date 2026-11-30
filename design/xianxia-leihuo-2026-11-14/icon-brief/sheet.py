from PIL import Image
import os
root='/Users/zhangnu/WeChatProjects/rainy-mushroom/'
ns=['sj_sancai','sj_formation','sj_jinghong','sj_qinglian']
c=Image.new('RGB',(256*4,256),'white')
for i,n in enumerate(ns): c.paste(Image.open(root+'cocos-pilot/assets/resources/tower-skill-icons/'+n+'.png').convert('RGB'),(256*i,0))
out=root+'design/xianxia-leihuo-2026-11-14/icon-brief/existing-icons.png'
c.save(out);print(out,os.path.getsize(out))
