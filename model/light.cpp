// Bake visibility into split vertices, preserving material and picking IDs.
// Run from the repository root, after Blender has written outputs/mesh.raw.
#include <cstdio>
#include <vector>
#include <cmath>
#include <map>
#include <algorithm>
#include <cstring>
using namespace std;
using byte_t=unsigned char;
struct Vec {
    float x,y,z;
    float at(int i)const{return i==0?x:i==1?y:z;}
    Vec operator+(Vec v)const{return {x+v.x,y+v.y,z+v.z};}
    Vec operator-(Vec v)const{return {x-v.x,y-v.y,z-v.z};}
    Vec operator*(float a)const{return {x*a,y*a,z*a};}
    float dot(Vec v)const{return x*v.x+y*v.y+z*v.z;}
    Vec cross(Vec v)const{return {y*v.z-z*v.y,z*v.x-x*v.z,x*v.y-y*v.x};}
    Vec unit()const{return *this*(1/sqrtf(max(dot(*this),1e-15f)));}
};
struct Vertex{
    Vec p,n;
    float u,v;
    byte_t rgb[3],station,fx,pad[3];
    Vertex middle(const Vertex& b)const{
        Vertex r=*this;
        r.p=(p+b.p)*.5f;r.n=(n+b.n).unit();
        r.u=(u+b.u)*.5f;r.v=(v+b.v)*.5f;
        return r;
    }
};
struct Face{Vec a,b,c,center;};
vector<Face> faces;
struct Node {
    Vec lo={99,99,99},hi={-99,-99,-99};
    int first,last,child=-1;
    void add(Vec v){
        lo={min(lo.x,v.x),min(lo.y,v.y),min(lo.z,v.z)};
        hi={max(hi.x,v.x),max(hi.y,v.y),max(hi.z,v.z)};
    }
};
vector<Node> nodes;
void build(int index,int l,int r){
    Node node; node.first=l;node.last=r;
    for(int i=l;i<r;i++){
        auto &f=faces[i];node.add(f.a);node.add(f.a+f.b);node.add(f.a+f.c);
    }
    if(r-l>6){
        Vec d=node.hi-node.lo;
        int axis=d.x>d.y && d.x>d.z?0:d.y>d.z?1:2;
        int mid=(l+r)/2;
        nth_element(faces.begin()+l,faces.begin()+mid,faces.begin()+r,[=](auto &a,auto &b){
            return a.center.at(axis)<b.center.at(axis);
        });
        node.child=nodes.size();nodes.resize(node.child+2);
        build(node.child,l,mid);build(node.child+1,mid,r);
    }
    nodes[index]=node;
}
float trace(Vec o,Vec d,float distance){
    Vec inv={1/(d.x+1e-15f),1/(d.y+1e-15f),1/(d.z+1e-15f)};
    int stack[48]={0},k=1;
    while(k){
        auto &n=nodes[stack[--k]];
        Vec a=n.lo-o,b=n.hi-o;
        float start=0,end=distance;
        for(int i=0;i<3;i++){
            float x=a.at(i)*inv.at(i),y=b.at(i)*inv.at(i);
            start=max(start,min(x,y));end=min(end,max(x,y));
        }
        if(end<start)continue;
        if(n.child>=0){stack[k++]=n.child;stack[k++]=n.child+1;continue;}
        for(int i=n.first;i<n.last;i++){
            auto &f=faces[i];Vec h=d.cross(f.c);float det=f.b.dot(h);
            if(abs(det)<1e-9)continue;
            Vec s=o-f.a;float u=s.dot(h)/det;
            if(u<0||u>1)continue;
            Vec q=s.cross(f.b);float v=d.dot(q)/det;
            if(v<0||u+v>1)continue;
            float t=f.c.dot(q)/det;
            if(t>.002f)distance=min(distance,t);
        }
    }
    return distance;
}
struct Packed {
    short p[3];signed char n[3];byte_t rgb[3],station,fx,uv[2],ao,key;
    bool operator <(const Packed& b) const{return memcmp(this,&b,sizeof(Packed))<0;}
};
map<Packed,unsigned> keys;
vector<Packed> vertices;
vector<unsigned> indices;
void emit(const Vertex &v){
    Packed p={};
    for(int i=0;i<3;i++){
        p.p[i]=roundf(v.p.at(i)*4000);
        p.n[i]=roundf(v.n.at(i)*127);
        p.rgb[i]=v.rgb[i];
    }
    p.station=v.station;p.fx=v.fx;p.uv[0]=roundf(v.u*255);p.uv[1]=roundf(v.v*255);
    auto [it,insert]=keys.emplace(p,vertices.size());
    if(insert)vertices.push_back(p);
    indices.push_back(it->second);
}
void split(Vertex a,Vertex b,Vertex c,float len){
    Vec ab=b.p-a.p,bc=c.p-b.p,ca=a.p-c.p;
    float x=ab.dot(ab),y=bc.dot(bc),z=ca.dot(ca);
    if(max({x,y,z})<=len*len){emit(a);emit(b);emit(c);return;}
    if(y>=x&&y>=z){swap(a,b);swap(b,c);}
    else if(z>x){swap(a,c);swap(b,c);}
    auto mid=a.middle(b);
    split(a,mid,c,len);split(mid,b,c,len);
}
int main(){
    static_assert(sizeof(Vertex)==40&&sizeof(Packed)==18);
    auto file=fopen("outputs/mesh.raw","rb");if(!file)return 1;
    Vertex t[3];
    while(fread(t,sizeof(t),1,file)){
        Vec a=t[0].p,b=t[1].p,c=t[2].p;
        if(t[0].fx!=1)faces.push_back({a,b-a,c-a,(a+b+c)*(1.f/3)});
        Vec q=(b-a).cross(c-a);
        float area=sqrt(q.dot(q));
        float detail=area<.07f?20:area<.27f?.82f:.52f;
        if(t[0].n.z>.99&&abs(a.z)<.03&&area>1)detail=.155f;
        if(area<.075f*max({(a-b).dot(a-b),(b-c).dot(b-c),(c-a).dot(c-a)})||t[0].n.z<-.92||a.z<-.06||t[0].fx>=10)detail=20;
        split(t[0],t[1],t[2],detail);
    }
    fclose(file);nodes.resize(1);build(0,0,faces.size());
    printf("%zu vertices, %zu triangles\n",vertices.size(),indices.size()/3);fflush(stdout);
    // Rotate a cosine-weighted hemisphere onto each surface and sample a disk softbox.
    #pragma omp parallel for schedule(dynamic,128)
    for(unsigned i=0;i<vertices.size();i++){
        auto &p=vertices[i];
        Vec o={p.p[0]/4000.f,p.p[1]/4000.f,p.p[2]/4000.f};
        Vec n=Vec{p.n[0]/127.f,p.n[1]/127.f,p.n[2]/127.f}.unit();
        o=o+n*.009f;
        Vec u=n.cross(abs(n.z)>.95f?Vec{1,0,0}:Vec{0,0,1}).unit(),v=n.cross(u);
        float ao=0,key=0;
        int count=80;
        for(int j=0;j<count;j++){
            float t=(j+.5f)/count,r=sqrtf(t),a=j*2.39996323f;
            float x=r*cosf(a),y=r*sinf(a);
            Vec ray=u*x+v*y+n*sqrtf(1-t);
            float hit=trace(o,ray,3.4);
            ao+=min(1.f,hit*1.23f/(hit+.77f));
            Vec dir=Vec{.25f+x*.53f,-.58f+y*.53f,1}.unit();
            if(n.dot(dir)>0&&trace(o,dir,12)>11.99)key+=1;
        }
        p.ao=roundf(ao*255/count);p.key=roundf(key*255/count);
    }
    auto out=fopen("outputs/mesh.bin","wb");if(!out)return 1;
    unsigned size=vertices.size();fwrite(&size,4,1,out);fwrite(vertices.data(),18,size,out);
    fwrite(indices.data(),4,indices.size(),out);fclose(out);
}
