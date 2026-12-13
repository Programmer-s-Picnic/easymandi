import 'package:flutter/material.dart';
import 'product.dart';
import 'i18n.dart';

const _green=Color(0xFF176B46);
const _ink=Color(0xFF28374B);
const _muted=Color(0xFF687989);

class StoreGallery extends StatelessWidget {
  const StoreGallery({super.key,required this.products,required this.categories,
    required this.selectedCategory,required this.quantities,required this.favorites,
    required this.onCategorySelected,required this.onProductTap,
    required this.onQuantityChanged,required this.onFavoriteTap,this.onCatalogScroll});
  final List<Product> products;
  final List<String> categories;
  final String selectedCategory;
  final Map<String,int> quantities;
  final Set<String> favorites;
  final ValueChanged<String> onCategorySelected;
  final ValueChanged<Product> onProductTap;
  final void Function(Product,int) onQuantityChanged;
  final ValueChanged<Product> onFavoriteTap;
  final ValueChanged<double>? onCatalogScroll;

  String _categoryIcon(String name){
    final value=name.toLowerCase();
    if(value=='all')return '🛒';
    if(value.contains('fruit'))return '🍎';
    if(value.contains('leaf')||value.contains('green'))return '🥬';
    if(value.contains('essential')||value.contains('grocery'))return '🧄';
    if(value.contains('vegetable'))return '🥕';
    if(value.contains('premium')||value.contains('exotic'))return '🥑';
    return '🥬';
  }

  Widget _category(String name,{required bool compact}){
    final selected=name==selectedCategory;
    return Semantics(button:true,selected:selected,child:InkWell(
      borderRadius:BorderRadius.circular(14),onTap:()=>onCategorySelected(name),
      child:AnimatedContainer(duration:const Duration(milliseconds:180),
        padding:EdgeInsets.symmetric(horizontal:2,vertical:compact?8:11),
        decoration:BoxDecoration(color:selected?const Color(0xFFE4EFFF):Colors.transparent,
          borderRadius:BorderRadius.circular(14),
          border:Border.all(color:selected?const Color(0xFFBDD7F3):Colors.transparent)),
        child:Column(mainAxisSize:MainAxisSize.min,children:[
          Container(height:compact?32:46,width:compact?32:46,alignment:Alignment.center,
            decoration:BoxDecoration(color:selected?Colors.white:const Color(0xFFF4F8FC),
              borderRadius:BorderRadius.circular(15)),
            child:Text(_categoryIcon(name),style:TextStyle(fontSize:compact?21:26))),
          const SizedBox(height:6),
          Text(categoryText(name),maxLines:compact?3:2,overflow:TextOverflow.ellipsis,
            textAlign:TextAlign.center,style:TextStyle(fontSize:compact?10.5:11.5,height:1.12,
              fontWeight:selected?FontWeight.w800:FontWeight.w500,
              color:selected?const Color(0xFF2258A0):_ink)),
        ]))));
  }

  Widget _photo(Product p,{required bool compact}){
    final fallback=Container(alignment:Alignment.center,color:const Color(0xFFEFF5EA),
      child:Text(p.emoji,style:TextStyle(fontSize:compact?32:58)));
    if(p.imageUrl.isEmpty)return fallback;
    return Image.network(p.imageUrl,fit:BoxFit.cover,width:double.infinity,
      errorBuilder:(_,__,___)=>fallback,
      loadingBuilder:(context,image,progress)=>progress==null?image:fallback);
  }

  Widget _tile(Product p,{required bool compact}){
    final amount=quantities[p.id]??0;
    final selected=favorites.contains(p.id);
    return Material(color:Colors.white,borderRadius:BorderRadius.circular(15),
      clipBehavior:Clip.antiAlias,child:InkWell(onTap:()=>onProductTap(p),
      child:Padding(padding:EdgeInsets.all(compact?4:5),child:Column(
        crossAxisAlignment:CrossAxisAlignment.start,children:[
          Expanded(child:Stack(fit:StackFit.expand,children:[
            ClipRRect(borderRadius:BorderRadius.circular(12),child:_photo(p,compact:compact)),
            if(!p.available)Positioned.fill(child:DecoratedBox(decoration:BoxDecoration(
              color:Colors.white.withValues(alpha:0.58),
              borderRadius:BorderRadius.circular(12)))),
            if(!p.available)Positioned(top:0,left:0,right:compact?32:null,child:Container(
              padding:EdgeInsets.symmetric(horizontal:compact?2:6,vertical:compact?3:5),
              decoration:const BoxDecoration(color:Color(0xFFE8ECF1),
                borderRadius:BorderRadius.only(bottomRight:Radius.circular(9))),
              child:Text(tr('Sold out','स्टॉक खत्म'),maxLines:2,overflow:TextOverflow.ellipsis,style:TextStyle(fontSize:compact?9:10,color:_ink)))),
            Positioned(top:1,right:1,child:Material(color:Colors.white.withValues(alpha:0.95),
              shape:const CircleBorder(),child:IconButton(
                tooltip:selected?tr('Remove favorite','पसंदीदा हटाएँ'):tr('Add favorite','पसंदीदा जोड़ें'),
                constraints:compact?const BoxConstraints.tightFor(width:32,height:32):null,
                padding:compact?EdgeInsets.zero:const EdgeInsets.all(8),
                visualDensity:VisualDensity.compact,icon:Icon(
                  selected?Icons.favorite:Icons.favorite_border,
                  size:compact?18:21,color:const Color(0xFFD82971)),onPressed:()=>onFavoriteTap(p)))),
            Positioned(left:compact?1:5,right:compact?1:5,bottom:compact?2:5,child:SizedBox(height:36,
              child:!p.available?Container(
                alignment:Alignment.center,
                decoration:BoxDecoration(color:Colors.white,
                  borderRadius:BorderRadius.circular(10),
                  border:Border.all(color:const Color(0xFFC7D0DA))),
                child:Text(tr('Unavailable','उपलब्ध नहीं'),
                  maxLines:2,textAlign:TextAlign.center,overflow:TextOverflow.ellipsis,
                  style:TextStyle(color:_muted,fontWeight:FontWeight.bold,fontSize:compact?9:11)))
              :amount==0?OutlinedButton(
                style:OutlinedButton.styleFrom(backgroundColor:Colors.white,
                  foregroundColor:_green,side:const BorderSide(color:_green,width:1.5),
                  padding:EdgeInsets.zero,shape:RoundedRectangleBorder(
                    borderRadius:BorderRadius.circular(10))),
                onPressed:()=>onQuantityChanged(p,1),
                child:Text(tr('ADD','जोड़ें'),style:TextStyle(fontWeight:FontWeight.w900,fontSize:compact?11:14)))
              :Container(
                decoration:BoxDecoration(color:Colors.white,
                  border:Border.all(color:_green,width:1.5),
                  borderRadius:BorderRadius.circular(10)),
                child:Row(mainAxisAlignment:MainAxisAlignment.spaceEvenly,children:[
                  InkWell(onTap:()=>onQuantityChanged(p,-1),child:Icon(Icons.remove,color:_green,size:compact?16:20)),
                  Text('$amount',style:TextStyle(color:_green,fontWeight:FontWeight.w800,fontSize:compact?12:14)),
                  InkWell(onTap:amount>=99?null:()=>onQuantityChanged(p,1),
                    child:Icon(Icons.add,color:_green,size:compact?16:20)),
                ])))),
          ])),
          const SizedBox(height:6),
          Wrap(spacing:5,runSpacing:2,crossAxisAlignment:WrapCrossAlignment.center,children:[
            Container(padding:const EdgeInsets.symmetric(horizontal:5,vertical:3),
              decoration:BoxDecoration(color:const Color(0xFFE0F4E7),
                borderRadius:BorderRadius.circular(6)),
              child:Text('₹${p.unitPrice(amount)}',style:const TextStyle(color:_green,
                fontSize:14,fontWeight:FontWeight.w900))),
            if(p.mandiActive(amount)||p.compareAtPrice!=null)Text(
              p.compareAtPrice!=null
              ?tr('Market ₹${p.compareAtPrice}','बाज़ार ₹${p.compareAtPrice}')
              :tr('Regular ₹${p.price}','नियमित ₹${p.price}'),
              style:const TextStyle(color:_muted,fontSize:11,
                decoration:TextDecoration.lineThrough)),
          ]),
          if(p.compareAtPrice!=null)Text(
            tr('Market saving ₹${p.marketSavings(amount>0?amount:1)}','बाज़ार से बचत ₹${p.marketSavings(amount>0?amount:1)}'),
            maxLines:1,overflow:TextOverflow.ellipsis,
            style:const TextStyle(fontSize:10,fontWeight:FontWeight.bold,color:Color(0xFF18834C))),
          if(p.mandiActive(amount)&&p.mandiSavings(amount)>0)Text(tr(
            'Mandi discount ₹${p.mandiSavings(amount)}','मंडी छूट ₹${p.mandiSavings(amount)}'),
            maxLines:1,overflow:TextOverflow.ellipsis,
            style:const TextStyle(fontSize:10,fontWeight:FontWeight.bold,
              color:Color(0xFF18834C))),
          if(p.mandiEnabled)Text(p.mandiActive(amount)
            ?tr('🏷 MANDI','🏷 मंडी भाव')
            :tr('Mandi from ${p.mandiQuantity} · ₹${p.mandiPrice}','${p.mandiQuantity} से मंडी · ₹${p.mandiPrice}'),
            maxLines:1,overflow:TextOverflow.ellipsis,
            style:const TextStyle(color:Color(0xFF177C46),fontSize:10,fontWeight:FontWeight.w800)),
          const SizedBox(height:5),
          Text(productName(p.name,p.hindi),maxLines:2,overflow:TextOverflow.ellipsis,
            style:TextStyle(color:p.available?_ink:_muted,fontSize:12.5,
              height:1.12,fontWeight:FontWeight.w800)),
          const SizedBox(height:3),
          Text(p.unit,maxLines:1,overflow:TextOverflow.ellipsis,
            style:const TextStyle(color:_muted,fontSize:11)),
          if(p.description.isNotEmpty)Text(productDescription(p.description),
            maxLines:1,overflow:TextOverflow.ellipsis,
            style:const TextStyle(color:_muted,fontSize:10)),
        ]))));
  }

  @override Widget build(BuildContext context)=>LayoutBuilder(builder:(ctx,bounds){
    final compact=bounds.maxWidth<760;
    final rail=compact?(bounds.maxWidth*0.18).clamp(54.0,80.0).toDouble():98.0;
    final inset=compact?4.0:10.0;
    final gap=compact?5.0:10.0;
    final gridSpace=bounds.maxWidth-rail-2*inset;
    final cols=gridSpace>=750?4:3;
    final width=(gridSpace-gap*(cols-1))/cols;
    final textExtra=(MediaQuery.textScalerOf(context).scale(14)-14).clamp(0.0,70.0)*9;
    final height=compact?width.clamp(75.0,155.0)+175.0+textExtra:
      width.clamp(120.0,185.0)+112.0+textExtra;
    // Changes to the visible catalogue reset only the product lanes; cart
    // and favorite updates keep all existing scroll positions.
    final laneKey='$selectedCategory:${products.map((p)=>p.id).join(',')}';
    return Row(children:[
      SizedBox(width:rail,child:DecoratedBox(
        decoration:const BoxDecoration(color:Colors.white,
          border:Border(right:BorderSide(color:Color(0xFFE3EAF0)))),
        child:_CategoryScrollRail(
          compact:compact,itemCount:categories.length,
          itemBuilder:(_,i)=>_category(categories[i],compact:compact)))),
      Expanded(child:products.isEmpty?Center(child:Padding(
        padding:const EdgeInsets.all(15),
        child:Text(tr('No matching products','कोई मिलता उत्पाद नहीं'),
          textAlign:TextAlign.center)))
        :Padding(
          padding:EdgeInsets.symmetric(horizontal:inset),
          child:Row(
            crossAxisAlignment:CrossAxisAlignment.stretch,
            children:[
              for(var col=0;col<cols;col++) ...[
                if(col>0)SizedBox(width:gap),
                Expanded(child:NotificationListener<ScrollNotification>(
                  onNotification:(notification){
                    if(notification.depth==0 && notification is ScrollUpdateNotification){
                      onCatalogScroll?.call(notification.metrics.pixels);
                    }
                    return false;
                  },
                  child:ListView.builder(
                    key:ValueKey('product-column-$col-$laneKey'),
                    primary:false,
                    padding:const EdgeInsets.only(top:8,bottom:16),
                    itemCount:(products.length+cols-1-col)~/cols,
                    itemExtent:height+gap,
                    itemBuilder:(_,row){
                      final product=products[row*cols+col];
                      return Padding(
                        padding:EdgeInsets.only(bottom:gap),
                        child:KeyedSubtree(
                          key:ValueKey(product.id),
                          child:_tile(product,compact:compact),
                        ),
                      );
                    },
                  ),
                )),
              ],
            ],
          ),
        )),

    ]);
  });
}

// A dedicated controller keeps category gestures and position independent of
// every product lane, including when the catalogue is filtered or rebuilt.
class _CategoryScrollRail extends StatefulWidget {
  const _CategoryScrollRail({required this.compact,required this.itemCount,
    required this.itemBuilder});
  final bool compact;
  final int itemCount;
  final IndexedWidgetBuilder itemBuilder;

  @override
  State<_CategoryScrollRail> createState()=>_CategoryScrollRailState();
}

class _CategoryScrollRailState extends State<_CategoryScrollRail> {
  final _controller=ScrollController();

  @override
  void dispose(){
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context)=>Scrollbar(
    controller:_controller,
    thumbVisibility:true,
    thickness:3,
    radius:const Radius.circular(3),
    child:ListView.separated(
      key:const ValueKey('category-scroll'),
      controller:_controller,primary:false,
      physics:const AlwaysScrollableScrollPhysics(),
      padding:EdgeInsets.fromLTRB(widget.compact?2:4,8,5,12),
      itemCount:widget.itemCount,
      separatorBuilder:(_,__)=>const SizedBox(height:5),
      itemBuilder:widget.itemBuilder,
    ),
  );
}
