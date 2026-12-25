# boxes.py <folder from pawkit/art/box.py>: evens out the edge of every box and
# saves it for the web.
import sys,os,glob
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image,ImageFilter
out=os.path.dirname(os.path.abspath(__file__))+'/../docs/boxes/'
def pack(f):
    im=Image.open(f).convert('RGBA');alpha=im.getchannel('A')
    a=np.asarray(alpha)/255;s=np.clip((np.asarray(alpha.filter(ImageFilter.GaussianBlur(4)))/255-.36)/.28,0,1);s=s*s*(3-2*s)
    im.putalpha(Image.fromarray((np.minimum(a,s)*255+.5).astype(np.uint8)))
    name=out+os.path.basename(f)[:-4]+'.webp';im.save(name,quality=84,method=5);return os.path.getsize(name)
if __name__=='__main__':
    os.makedirs(out,exist_ok=True)
    with ThreadPoolExecutor(6) as pool:sizes=list(pool.map(pack,glob.glob(sys.argv[1]+'/*.png')))
    print(len(sizes),'boxes',sum(sizes)//1024,'KB')
